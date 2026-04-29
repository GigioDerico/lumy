import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { createServerClient, createServiceRoleClient } from "@/lib/supabase/server";

const QuerySchema = z.object({
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
});

type ProfileRow = {
  role: string;
  salon_id: string;
  is_active: boolean;
};

type EmployeeRow = {
  id: string;
};

type AppointmentRow = {
  id: string;
  status: string;
  start_time: string;
  end_time: string;
  customers: { id: string; name: string; phone: string | null } | null;
  services: { public_id: number; name: string; duration_minutes: number } | null;
  employees: { id: string; name: string; public_id: number } | null;
};

type TicketStatusRow = {
  appointment_id: string | null;
  status: string;
};

function getSpDateString() {
  return new Date().toLocaleDateString("sv", {
    timeZone: "America/Sao_Paulo",
  });
}

function getBoundsForDate(date: string) {
  const start = new Date(`${date}T00:00:00-03:00`);
  const end = new Date(start.getTime() + 24 * 60 * 60 * 1000);
  return { gte: start.toISOString(), lt: end.toISOString() };
}

export async function GET(request: NextRequest) {
  const parsed = QuerySchema.safeParse(
    Object.fromEntries(request.nextUrl.searchParams.entries())
  );
  if (!parsed.success) {
    return NextResponse.json({ error: "validation_error" }, { status: 400 });
  }

  const selectedDate = parsed.data.date ?? getSpDateString();
  const { gte, lt } = getBoundsForDate(selectedDate);

  const supabase = await createServerClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();
  if (userError || !user) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const admin = createServiceRoleClient();
  const { data: profile } = await admin
    .from("profiles")
    .select("role, salon_id, is_active")
    .eq("user_id", user.id)
    .maybeSingle<ProfileRow>();

  if (!profile || !profile.is_active) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const allowedRoles = new Set(["admin", "receptionist", "professional"]);
  if (!allowedRoles.has(profile.role)) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  const { data: employee } = await admin
    .from("employees")
    .select("id")
    .eq("user_id", user.id)
    .eq("salon_id", profile.salon_id)
    .is("deleted_at", null)
    .maybeSingle<EmployeeRow>();

  let query = admin
    .from("appointments")
    .select(
      `
      id,
      status,
      start_time,
      end_time,
      customers ( id, name, phone ),
      services ( public_id, name, duration_minutes ),
      employees ( id, name, public_id )
    `
    )
    .eq("salon_id", profile.salon_id)
    .is("deleted_at", null)
    .gte("start_time", gte)
    .lt("start_time", lt)
    .order("start_time", { ascending: true });

  if (profile.role === "professional" && employee) {
    query = query.eq("employee_id", employee.id);
  }

  const { data: appointments, error: appointmentsError } =
    await query.returns<AppointmentRow[]>();
  if (appointmentsError) {
    console.error("[api/mobile/agenda] appointments", appointmentsError);
    return NextResponse.json({ error: "internal_error" }, { status: 500 });
  }

  const appointmentIds = (appointments ?? []).map((item) => item.id);
  const ticketsByAppointment = new Map<string, string>();

  if (appointmentIds.length > 0) {
    const { data: tickets } = await admin
      .from("cashier_tickets")
      .select("appointment_id, status")
      .eq("salon_id", profile.salon_id)
      .in("appointment_id", appointmentIds)
      .is("deleted_at", null)
      .returns<TicketStatusRow[]>();

    for (const ticket of tickets ?? []) {
      if (ticket.appointment_id) {
        ticketsByAppointment.set(ticket.appointment_id, ticket.status);
      }
    }
  }

  const items = (appointments ?? []).map((item) => ({
    id: item.id,
    status: item.status,
    startTime: item.start_time,
    endTime: item.end_time,
    customerName: item.customers?.name ?? "Cliente não informado",
    customerPhone: item.customers?.phone ?? null,
    serviceName: item.services?.name ?? "Serviço",
    durationMinutes: item.services?.duration_minutes ?? 0,
    professionalName: item.employees?.name ?? "Profissional",
    comandaStatus: ticketsByAppointment.get(item.id) ?? null,
  }));

  return NextResponse.json({
    date: selectedDate,
    total: items.length,
    items,
  });
}
