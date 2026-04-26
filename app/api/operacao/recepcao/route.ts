import { type NextRequest, NextResponse } from "next/server";

import { createServerClient, createServiceRoleClient } from "@/lib/supabase/server";
import type { RecepcaoResponse, OperationalStatus } from "@/features/recepcao/types";

const ALLOWED_ROLES = ["admin", "receptionist"] as const;

function getSpDayBoundsUTC(): { gte: string; lt: string } {
  const spDateStr = new Date().toLocaleDateString("sv", {
    timeZone: "America/Sao_Paulo",
  });
  const todayStart = new Date(`${spDateStr}T00:00:00-03:00`);
  const todayEnd = new Date(todayStart.getTime() + 24 * 60 * 60 * 1000);
  return { gte: todayStart.toISOString(), lt: todayEnd.toISOString() };
}

function computeAppointmentOperationalStatus(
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

function computeCommandOperationalStatus(status: string): OperationalStatus {
  switch (status) {
    case "em_aberto":
      return "aguardando";
    case "em_atendimento":
      return "em_atendimento";
    case "aguardando_pagamento":
      return "chegada_registrada";
    case "finalizada":
      return "finalizado";
    case "cancelada":
      return "cancelado";
    default:
      return "aguardando";
  }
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

type CommandRow = {
  id: string;
  public_id: number;
  status: string;
  open_time: string;
  customers: { id: string; name: string; phone: string | null } | null;
  cashier_ticket_items: { id: string; services: { id: string; name: string } | null; employees: { id: string; name: string } | null }[];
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

    // Fetch appointments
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

    // Fetch open commands from today (all non-deleted, filter status in code)
    const { data: commandsData, error: commandsError } = await adminClient
      .from("cashier_tickets")
      .select(
        `
        id,
        public_id,
        status,
        open_time,
        customers ( id, name, phone ),
        cashier_ticket_items ( id, services ( id, name ), employees ( id, name ) )
      `
      )
      .eq("salon_id", profile.salon_id)
      .is("deleted_at", null)
      .gte("open_time", gte)
      .lt("open_time", lt)
      .order("open_time", { ascending: true });

    if (commandsError) throw commandsError;

    const appointmentItems = ((appointmentsData as unknown as AppointmentRow[]) ?? []).map((row) => {
      const operationalStatus = computeAppointmentOperationalStatus(
        row.status,
        row.arrived_at,
        row.start_time,
        row.end_time
      );

      return {
        id: row.id,
        public_id: row.public_id,
        type: "appointment" as const,
        status: row.status,
        start_time: row.start_time,
        end_time: row.end_time,
        arrived_at: row.arrived_at,
        operational_status: operationalStatus,
        customer: row.customers ?? { id: "", name: "Desconhecido", phone: null },
        service: row.services ?? { id: "", name: "Serviço não informado" },
        professional: row.employees ?? { id: "", name: "Profissional não informado" },
      };
    });

    const commandItems = ((commandsData as unknown as CommandRow[]) ?? [])
      .filter((row) => {
        const effectiveStatus = row.status ?? "em_aberto";
        return effectiveStatus !== "finalizada" && effectiveStatus !== "cancelada";
      })
      .map((row) => {
        const effectiveStatus = row.status ?? "em_aberto";
        const operationalStatus = computeCommandOperationalStatus(effectiveStatus);
        // Use first item's service/employee as representative, or fallback
        const firstItem = row.cashier_ticket_items?.[0];

        return {
          id: row.id,
          public_id: row.public_id,
          type: "command" as const,
          status: effectiveStatus,
          start_time: null,
          end_time: null,
          arrived_at: null,
          operational_status: operationalStatus,
          customer: row.customers ?? { id: "", name: "Desconhecido", phone: null },
          service: firstItem?.services ?? { id: "", name: "Comanda sem serviço" },
          professional: firstItem?.employees ?? { id: "", name: "Não atribuído" },
        };
      });

    // Merge and sort by time (appointments have start_time, commands have open_time as start_time)
    const allItems = [...appointmentItems, ...commandItems].sort((a, b) => {
      const timeA = a.start_time ?? a.id;
      const timeB = b.start_time ?? b.id;
      return timeA.localeCompare(timeB);
    });

    const summary = {
      total: allItems.length,
      aguardando: allItems.filter((a) => a.operational_status === "aguardando").length,
      chegada_registrada: allItems.filter((a) => a.operational_status === "chegada_registrada").length,
      em_atendimento: allItems.filter((a) => a.operational_status === "em_atendimento").length,
      finalizados: allItems.filter((a) => a.operational_status === "finalizado").length,
      cancelados: allItems.filter((a) => a.operational_status === "cancelado").length,
    };

    const response: RecepcaoResponse = {
      items: allItems as RecepcaoResponse["items"],
      summary,
    };

    return NextResponse.json(response);
  } catch {
    return NextResponse.json({ error: "internal_error" }, { status: 500 });
  }
}
