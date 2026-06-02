import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { createServerClient, createServiceRoleClient } from "@/lib/supabase/server";

const ALLOWED_ROLES = ["admin", "receptionist", "professional"] as const;

const CreateFromAppointmentSchema = z.object({
  appointmentId: z.string().uuid("appointmentId inválido"),
});

async function getAuthenticatedProfile() {
  const supabase = await createServerClient();
  const {
    data: { user },
    error: sessionError,
  } = await supabase.auth.getUser();

  if (sessionError || !user) {
    return { user: null, profile: null, unauthorized: true as const };
  }

  const adminClient = createServiceRoleClient();

  const { data: profile, error: profileError } = await adminClient
    .from("profiles")
    .select("role, salon_id")
    .eq("user_id", user.id)
    .maybeSingle<{ role: string; salon_id: string }>();

  if (profileError || !profile) {
    return { user: null, profile: null, unauthorized: true as const };
  }

  if (!(ALLOWED_ROLES as readonly string[]).includes(profile.role)) {
    return { user, profile, unauthorized: false as const, forbidden: true as const };
  }

  return { user, profile, unauthorized: false as const, forbidden: false as const };
}

type AppointmentRow = {
  id: string;
  status: string;
  start_time: string;
  customer_id: string;
  service_id: string;
  employee_id: string;
};

export async function POST(request: NextRequest) {
  const auth = await getAuthenticatedProfile();
  if (auth.unauthorized) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  if (auth.forbidden) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }
  if (!auth.profile) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const body = (await request.json().catch(() => null)) as unknown;
  const parsed = CreateFromAppointmentSchema.safeParse(body ?? {});
  if (!parsed.success) {
    return NextResponse.json(
      { error: "validation_error", details: parsed.error.issues[0]?.message },
      { status: 400 }
    );
  }

  const { appointmentId } = parsed.data;
  const adminClient = createServiceRoleClient();

  try {
    // Buscar agendamento
    const { data: appointment } = await adminClient
      .from("appointments")
      .select("id, status, start_time, customer_id, service_id, employee_id")
      .eq("id", appointmentId)
      .eq("salon_id", auth.profile.salon_id)
      .maybeSingle<AppointmentRow>();

    if (!appointment) {
      return NextResponse.json({ error: "appointment_not_found" }, { status: 404 });
    }

    // Bloquear agendamentos cancelados ou finalizados
    if (appointment.status === "Cancelado" || appointment.status === "Finalizado") {
      return NextResponse.json({ error: "APPOINTMENT_NOT_ELIGIBLE" }, { status: 422 });
    }

    // Verificar duplicidade: comanda ativa já vinculada a este agendamento
    const { data: existingTicket } = await adminClient
      .from("cashier_tickets")
      .select("id, public_id")
      .eq("appointment_id", appointmentId)
      .eq("salon_id", auth.profile.salon_id)
      .is("deleted_at", null)
      .not("status", "in", '("cancelada")')
      .maybeSingle<{ id: string; public_id: number }>();

    if (existingTicket) {
      return NextResponse.json(
        {
          error: "duplicate_command",
          existingComandaId: existingTicket.id,
          existingCmdNumber: `CMD-${existingTicket.public_id.toString().padStart(4, "0")}`,
        },
        { status: 409 }
      );
    }

    // Buscar preço do serviço
    const { data: service } = await adminClient
      .from("services")
      .select("id, price")
      .eq("id", appointment.service_id)
      .maybeSingle<{ id: string; price: number }>();

    // Criar comanda
    const { data: ticket, error: ticketError } = await adminClient
      .from("cashier_tickets")
      .insert({
        salon_id: auth.profile.salon_id,
        customer_id: appointment.customer_id,
        appointment_id: appointmentId,
        is_paid: false,
        total_amount: service?.price ?? 0,
        payment_method: "dinheiro",
        status: "em_aberto",
        open_time: appointment.start_time,
      })
      .select("id, public_id")
      .single<{ id: string; public_id: number }>();

    if (ticketError || !ticket) {
      throw ticketError ?? new Error("failed_to_create_ticket");
    }

    // Criar item se serviço disponível
    if (service) {
      const { error: itemError } = await adminClient.from("cashier_ticket_items").insert({
        cashier_ticket_id: ticket.id,
        salon_id: auth.profile.salon_id,
        service_id: appointment.service_id,
        employee_id: appointment.employee_id,
        executor_employee_id: appointment.employee_id,
        price: service.price,
      });

      // Item é obrigatório para manter a comanda consistente (sem serviço, sem valor).
      // Se falhar, desfaz a comanda recém-criada para não deixar órfã.
      if (itemError) {
        await adminClient.from("cashier_tickets").delete().eq("id", ticket.id);
        throw itemError;
      }
    }

    const cmdNumber = `CMD-${ticket.public_id.toString().padStart(4, "0")}`;

    return NextResponse.json(
      { id: ticket.id, publicId: ticket.public_id, cmdNumber },
      { status: 201 }
    );
  } catch {
    return NextResponse.json({ error: "internal_error" }, { status: 500 });
  }
}
