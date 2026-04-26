import { type NextRequest, NextResponse } from "next/server";

import { createServerClient, createServiceRoleClient } from "@/lib/supabase/server";
import type { RecepcaoResponse, OperationalStatus, AppointmentStatus } from "@/features/recepcao/types";

const ALLOWED_ROLES = ["admin", "receptionist"] as const;

function getSpDayBoundsUTC(): { gte: string; lt: string } {
  const spDateStr = new Date().toLocaleDateString("sv", {
    timeZone: "America/Sao_Paulo",
  });
  const todayStart = new Date(`${spDateStr}T00:00:00-03:00`);
  const todayEnd = new Date(todayStart.getTime() + 24 * 60 * 60 * 1000);
  return { gte: todayStart.toISOString(), lt: todayEnd.toISOString() };
}

function computeOperationalStatus(
  status: string,
  arrivedAt: string | null,
  startTime: string,
  endTime: string
): OperationalStatus {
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
  status: string;
  start_time: string;
  end_time: string;
  arrived_at: string | null;
  customers: { id: string; name: string; phone: string | null } | null;
  services: { id: string; name: string } | null;
  employees: { id: string; name: string } | null;
};

export async function GET(_request: NextRequest) {
  const supabase = await createServerClient();
  const {
    data: { user },
    error: sessionError,
  } = await supabase.auth.getUser();

  if (sessionError || !user) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const adminClient = createServiceRoleClient();

  const { data: profile, error: profileError } = await adminClient
    .from("profiles")
    .select("role, salon_id")
    .eq("user_id", user.id)
    .maybeSingle<{ role: string; salon_id: string }>();

  if (profileError || !profile) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  if (!(ALLOWED_ROLES as readonly string[]).includes(profile.role)) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  try {
    const { gte, lt } = getSpDayBoundsUTC();

    // Fetch appointments only (commands are shown separately in OpenCommandsList)
    const { data: appointmentsData, error: appointmentsError } = await adminClient
      .from("appointments")
      .select(
        `
        id,
        public_id,
        status,
        start_time,
        end_time,
        arrived_at,
        customers ( id, name, phone ),
        services ( id, name ),
        employees ( id, name )
      `
      )
      .eq("salon_id", profile.salon_id)
      .is("deleted_at", null)
      .gte("start_time", gte)
      .lt("start_time", lt)
      .order("start_time", { ascending: true });

    if (appointmentsError) throw appointmentsError;

    const appointments = ((appointmentsData as unknown as AppointmentRow[]) ?? []).map((row) => {
      const operationalStatus = computeOperationalStatus(
        row.status,
        row.arrived_at,
        row.start_time,
        row.end_time
      );

      return {
        id: row.id,
        public_id: row.public_id,
        status: row.status as AppointmentStatus,
        start_time: row.start_time,
        end_time: row.end_time,
        arrived_at: row.arrived_at,
        operational_status: operationalStatus,
        customer: row.customers ?? { id: "", name: "Desconhecido", phone: null },
        service: row.services ?? { id: "", name: "Serviço não informado" },
        professional: row.employees ?? { id: "", name: "Profissional não informado" },
      };
    });

    const summary = {
      total: appointments.length,
      aguardando: appointments.filter((a) => a.operational_status === "aguardando").length,
      chegada_registrada: appointments.filter((a) => a.operational_status === "chegada_registrada").length,
      em_atendimento: appointments.filter((a) => a.operational_status === "em_atendimento").length,
      finalizados: appointments.filter((a) => a.operational_status === "finalizado").length,
      cancelados: appointments.filter((a) => a.operational_status === "cancelado").length,
    };

    const response: RecepcaoResponse = {
      appointments,
      summary,
    };

    return NextResponse.json(response);
  } catch {
    return NextResponse.json({ error: "internal_error" }, { status: 500 });
  }
}
