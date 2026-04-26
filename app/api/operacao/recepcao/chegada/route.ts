import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { createServerClient, createServiceRoleClient } from "@/lib/supabase/server";
import type { RegistrarChegadaResponse, DesfazerChegadaResponse, RecepcaoAppointment } from "@/features/recepcao/types";

const ALLOWED_ROLES = ["admin", "receptionist"] as const;

const BodySchema = z.object({
  appointment_id: z.string().uuid("appointment_id inválido"),
});

function computeOperationalStatus(
  status: string,
  arrivedAt: string | null,
  startTime: string,
  endTime: string
): RecepcaoAppointment["operational_status"] {
  const now = new Date();
  const start = new Date(startTime);
  const end = new Date(endTime);

  if (status === "Finalizado") return "finalizado";
  if (status === "Cancelado") return "cancelado";
  if (arrivedAt) {
    if (now >= start && now <= end) return "em_atendimento";
    return "chegada_registrada";
  }
  if (now > start) return "atrasado";
  return "aguardando";
}

type AppointmentRow = {
  id: string;
  public_id: number;
  customer_id: string;
  service_id: string;
  employee_id: string;
  status: string;
  start_time: string;
  end_time: string;
  arrived_at: string | null;
  customers: { id: string; name: string; phone: string | null } | null;
  services: { id: string; name: string; price: number } | null;
  employees: { id: string; name: string } | null;
};

async function getProfile(adminClient: ReturnType<typeof createServiceRoleClient>, userId: string) {
  const { data: profile, error } = await adminClient
    .from("profiles")
    .select("role, salon_id")
    .eq("user_id", userId)
    .maybeSingle<{ role: string; salon_id: string }>();
  if (error || !profile) return null;
  if (!(ALLOWED_ROLES as readonly string[]).includes(profile.role)) return null;
  return profile;
}

async function fetchAppointment(
  adminClient: ReturnType<typeof createServiceRoleClient>,
  appointmentId: string,
  salonId: string
): Promise<AppointmentRow | null> {
  const { data } = await adminClient
    .from("appointments")
    .select(
      `
      id,
      public_id,
      customer_id,
      service_id,
      employee_id,
      status,
      start_time,
      end_time,
      arrived_at,
      customers ( id, name, phone ),
      services ( id, name, price ),
      employees ( id, name )
    `
    )
    .eq("id", appointmentId)
    .eq("salon_id", salonId)
    .is("deleted_at", null)
    .maybeSingle<AppointmentRow>();
  return data ?? null;
}

function toRecepcaoAppointment(row: AppointmentRow): RecepcaoAppointment {
  return {
    id: row.id,
    public_id: row.public_id,
    type: "appointment",
    status: row.status as RecepcaoAppointment["status"],
    start_time: row.start_time,
    end_time: row.end_time,
    arrived_at: row.arrived_at,
    operational_status: computeOperationalStatus(row.status, row.arrived_at, row.start_time, row.end_time),
    customer: row.customers ?? { id: "", name: "Desconhecido", phone: null },
    service: row.services ? { id: row.services.id, name: row.services.name } : { id: "", name: "Serviço não informado" },
    professional: row.employees ?? { id: "", name: "Profissional não informado" },
  };
}

export async function POST(request: NextRequest) {
  const supabase = await createServerClient();
  const {
    data: { user },
    error: sessionError,
  } = await supabase.auth.getUser();

  if (sessionError || !user) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const rawBody = (await request.json().catch(() => null)) as unknown;
  const parsedBody = BodySchema.safeParse(rawBody ?? {});
  if (!parsedBody.success) {
    return NextResponse.json(
      { error: "validation_error", details: parsedBody.error.issues },
      { status: 400 }
    );
  }

  const adminClient = createServiceRoleClient();
  const profile = await getProfile(adminClient, user.id);
  if (!profile) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  const appointment = await fetchAppointment(adminClient, parsedBody.data.appointment_id, profile.salon_id);
  if (!appointment) {
    return NextResponse.json({ error: "appointment_not_found" }, { status: 404 });
  }

  if (appointment.status === "Cancelado") {
    return NextResponse.json(
      { error: "invalid_state", message: "Não é possível registrar chegada para agendamento cancelado" },
      { status: 400 }
    );
  }

  // Idempotent UPDATE: only set arrived_at if currently NULL
  const { data: updated, error: updateError } = await adminClient
    .from("appointments")
    .update({ arrived_at: new Date().toISOString() })
    .eq("id", parsedBody.data.appointment_id)
    .eq("salon_id", profile.salon_id)
    .is("deleted_at", null)
    .is("arrived_at", null)
    .select("id, public_id, customer_id, service_id, employee_id, status, start_time, end_time, arrived_at, customers ( id, name, phone ), services ( id, name, price ), employees ( id, name )")
    .maybeSingle<AppointmentRow>();

  if (updateError) {
    return NextResponse.json({ error: "internal_error" }, { status: 500 });
  }

  // If no row was updated, it means arrived_at was already set; fetch current state
  const finalRow = updated ?? appointment;

  // Auto-create command if this was a fresh arrival (not idempotent)
  if (updated && finalRow.customers && finalRow.services && finalRow.employees) {
    try {
      // Check if customer already has an active command
      const { data: existingCommand } = await adminClient
        .from("cashier_tickets")
        .select("id")
        .eq("customer_id", finalRow.customer_id)
        .eq("salon_id", profile.salon_id)
        .is("deleted_at", null)
        .order("open_time", { ascending: false })
        .limit(1)
        .maybeSingle();

      const effectiveStatus = (existingCommand as { status?: string } | null)?.status ?? "em_aberto";
      const hasActiveCommand = existingCommand && effectiveStatus !== "finalizada" && effectiveStatus !== "cancelada";

      if (!hasActiveCommand) {
        // Call RPC to create command + add service
        await adminClient.rpc("add_service_to_cashier_ticket", {
          p_salon_id: profile.salon_id,
          p_user_id: user.id,
          p_customer_id: finalRow.customer_id,
          p_service_id: finalRow.service_id,
          p_employee_id: finalRow.employee_id,
          p_price: finalRow.services.price ?? 0,
        });
      }
    } catch {
      // Silently ignore command creation errors — arrival still succeeded
    }
  }

  const response = toRecepcaoAppointment(finalRow);
  return NextResponse.json(response);
}

export async function DELETE(request: NextRequest) {
  const supabase = await createServerClient();
  const {
    data: { user },
    error: sessionError,
  } = await supabase.auth.getUser();

  if (sessionError || !user) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const rawBody = (await request.json().catch(() => null)) as unknown;
  const parsedBody = BodySchema.safeParse(rawBody ?? {});
  if (!parsedBody.success) {
    return NextResponse.json(
      { error: "validation_error", details: parsedBody.error.issues },
      { status: 400 }
    );
  }

  const adminClient = createServiceRoleClient();
  const profile = await getProfile(adminClient, user.id);
  if (!profile) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  const appointment = await fetchAppointment(adminClient, parsedBody.data.appointment_id, profile.salon_id);
  if (!appointment) {
    return NextResponse.json({ error: "appointment_not_found" }, { status: 404 });
  }

  if (appointment.status === "Finalizado" || appointment.status === "Cancelado") {
    return NextResponse.json(
      { error: "invalid_state", message: "Não é possível desfazer chegada para agendamento finalizado ou cancelado" },
      { status: 400 }
    );
  }

  // Idempotent UPDATE: only clear arrived_at if currently set
  const { data: updated, error: updateError } = await adminClient
    .from("appointments")
    .update({ arrived_at: null })
    .eq("id", parsedBody.data.appointment_id)
    .eq("salon_id", profile.salon_id)
    .is("deleted_at", null)
    .not("arrived_at", "is", null)
    .select("id, public_id, status, start_time, end_time, arrived_at, customers ( id, name, phone ), services ( id, name ), employees ( id, name )")
    .maybeSingle<AppointmentRow>();

  if (updateError) {
    return NextResponse.json({ error: "internal_error" }, { status: 500 });
  }

  const finalRow = updated ?? appointment;
  const response: DesfazerChegadaResponse = toRecepcaoAppointment({ ...finalRow, arrived_at: null });
  return NextResponse.json(response);
}
