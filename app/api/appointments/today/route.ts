import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { createServerClient, createServiceRoleClient } from "@/lib/supabase/server";
import type { Appointment, TodayAppointmentsResponse } from "@/features/appointments/types";

const QuerySchema = z.object({
  employee_id: z.coerce.number().int().min(1).optional(),
  status: z.enum(["Confirmado", "Pendente", "Finalizado", "Cancelado"]).optional(),
});

function getSpDayBoundsUTC(): { gte: string; lt: string } {
  const spDateStr = new Date().toLocaleDateString("sv", {
    timeZone: "America/Sao_Paulo",
  });
  const todayStart = new Date(`${spDateStr}T00:00:00-03:00`);
  const todayEnd = new Date(todayStart.getTime() + 24 * 60 * 60 * 1000);
  return { gte: todayStart.toISOString(), lt: todayEnd.toISOString() };
}

const ALLOWED_ROLES = ["admin", "professional", "receptionist"] as const;

type RawRow = {
  id: string;
  public_id: number;
  status: string;
  start_time: string;
  end_time: string;
  customers: { id: string; name: string; phone: string | null };
  services: { public_id: number; name: string; duration_minutes: number; price: number };
  employees: { public_id: number; name: string };
};

export async function GET(request: NextRequest) {
  const supabase = await createServerClient();
  const {
    data: { user },
    error: sessionError,
  } = await supabase.auth.getUser();

  if (sessionError || !user) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const { searchParams } = request.nextUrl;
  const raw = {
    employee_id: searchParams.get("employee_id") ?? undefined,
    status: searchParams.get("status") ?? undefined,
  };

  const parsed = QuerySchema.safeParse(raw);
  if (!parsed.success) {
    const field = String(parsed.error.issues[0]?.path[0]);
    if (field === "employee_id") {
      return NextResponse.json(
        { error: "invalid_employee_id", message: "employee_id deve ser um número válido" },
        { status: 400 }
      );
    }
    return NextResponse.json(
      {
        error: "invalid_status",
        message: "Status deve ser um de: Confirmado, Pendente, Finalizado, Cancelado",
      },
      { status: 400 }
    );
  }

  const { employee_id: employeeId, status } = parsed.data;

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
    let effectiveEmployeeId: string | undefined;

    if (employeeId !== undefined) {
      const { data: employee } = await adminClient
        .from("employees")
        .select("id")
        .eq("public_id", employeeId)
        .eq("salon_id", profile.salon_id)
        .is("deleted_at", null)
        .maybeSingle<{ id: string }>();

      if (!employee) {
        const response: TodayAppointmentsResponse = { count: 0, appointments: [] };
        return NextResponse.json(response);
      }

      effectiveEmployeeId = employee.id;
    }

    let query = adminClient
      .from("appointments")
      .select(
        `
        id,
        public_id,
        status,
        start_time,
        end_time,
        customers ( id, name, phone ),
        services ( public_id, name, duration_minutes, price ),
        employees ( public_id, name )
      `
      )
      .eq("salon_id", profile.salon_id)
      .is("deleted_at", null)
      .gte("start_time", gte)
      .lt("start_time", lt)
      .order("start_time", { ascending: true });

    if (effectiveEmployeeId) query = query.eq("employee_id", effectiveEmployeeId);
    if (status) query = query.eq("status", status);

    const { data, error: queryError } = await query;

    if (queryError) throw queryError;

    const appointments: Appointment[] = ((data as unknown as RawRow[]) ?? []).map((row) => ({
      id: row.id,
      public_id: row.public_id,
      status: row.status as Appointment["status"],
      start_time: row.start_time,
      end_time: row.end_time,
      customer: row.customers,
      service: {
        id: row.services.public_id,
        name: row.services.name,
        duration_minutes: row.services.duration_minutes,
        price: row.services.price / 100,
      },
      employee: { id: row.employees.public_id, name: row.employees.name },
    }));

    const response: TodayAppointmentsResponse = {
      count: appointments.length,
      appointments,
    };

    return NextResponse.json(response);
  } catch {
    return NextResponse.json({ error: "internal_error" }, { status: 500 });
  }
}
