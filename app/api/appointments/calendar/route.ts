import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import type {
  AppointmentStatus,
  CalendarAppointmentsResponse,
} from "@/features/appointments/types";
import { createServerClient, createServiceRoleClient } from "@/lib/supabase/server";

const ALLOWED_ROLES = ["admin", "professional", "receptionist"] as const;

const QuerySchema = z.object({
  range_start: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "range_start deve estar no formato YYYY-MM-DD"),
  range_end: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "range_end deve estar no formato YYYY-MM-DD"),
  employee_id: z.string().uuid("employee_id inválido").optional(),
  customer_id: z.string().uuid("customer_id inválido").optional(),
  status: z
    .string()
    .refine((value) =>
      value
        .split(",")
        .every((item) =>
          ["Confirmado", "Pendente", "Finalizado", "Cancelado"].includes(item)
        )
    )
    .optional(),
});

type ProfileRow = { role: string; salon_id: string };

type RawAppointmentRow = {
  id: string;
  public_id: number;
  status: string;
  start_time: string;
  end_time: string;
  notes: string | null;
  created_at: string;
  customers: { id: string; name: string; phone: string | null };
  services: { public_id: number; name: string; duration_minutes: number; price: number };
  employees: { public_id: number; name: string };
};

function getDateRangeBoundsUTC(
  rangeStart: string,
  rangeEnd: string
): { gte: string; lt: string } {
  const start = new Date(`${rangeStart}T00:00:00-03:00`);
  const endExclusive = new Date(`${rangeEnd}T00:00:00-03:00`);
  endExclusive.setUTCDate(endExclusive.getUTCDate() + 1);
  return { gte: start.toISOString(), lt: endExclusive.toISOString() };
}

export async function GET(request: NextRequest) {
  const supabase = await createServerClient();
  const {
    data: { user },
    error: sessionError,
  } = await supabase.auth.getUser();

  if (sessionError || !user) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const searchParams = request.nextUrl.searchParams;
  const parsed = QuerySchema.safeParse({
    range_start: searchParams.get("range_start") ?? undefined,
    range_end: searchParams.get("range_end") ?? undefined,
    employee_id: searchParams.get("employee_id") ?? undefined,
    customer_id: searchParams.get("customer_id") ?? undefined,
    status: searchParams.get("status") ?? undefined,
  });

  if (!parsed.success) {
    return NextResponse.json(
      { error: "validation_error", details: parsed.error.issues[0]?.message },
      { status: 400 }
    );
  }

  const { range_start, range_end, employee_id, customer_id, status } = parsed.data;
  const statuses = status ? status.split(",") : [];

  if (range_end < range_start) {
    return NextResponse.json(
      {
        error: "validation_error",
        details: "range_end não pode ser anterior a range_start",
      },
      { status: 400 }
    );
  }

  const adminClient = createServiceRoleClient();
  const { data: profile } = await adminClient
    .from("profiles")
    .select("role, salon_id")
    .eq("user_id", user.id)
    .maybeSingle<ProfileRow>();

  if (!profile) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  if (!(ALLOWED_ROLES as readonly string[]).includes(profile.role)) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  let effectiveEmployeeId = employee_id;

  if (profile.role === "professional") {
    const { data: ownEmployee } = await adminClient
      .from("employees")
      .select("id")
      .eq("user_id", user.id)
      .eq("salon_id", profile.salon_id)
      .is("deleted_at", null)
      .maybeSingle<{ id: string }>();

    if (!ownEmployee) {
      const response: CalendarAppointmentsResponse = {
        range_start,
        range_end,
        total: 0,
        appointments: [],
      };
      return NextResponse.json(response);
    }

    effectiveEmployeeId = ownEmployee.id;
  }

  const { gte, lt } = getDateRangeBoundsUTC(range_start, range_end);

  try {
    let countQuery = adminClient
      .from("appointments")
      .select("id", { count: "exact", head: true })
      .eq("salon_id", profile.salon_id)
      .is("deleted_at", null)
      .gte("start_time", gte)
      .lt("start_time", lt);

    if (effectiveEmployeeId) countQuery = countQuery.eq("employee_id", effectiveEmployeeId);
    if (customer_id) countQuery = countQuery.eq("customer_id", customer_id);
    if (statuses.length === 1) countQuery = countQuery.eq("status", statuses[0]);
    if (statuses.length > 1) countQuery = countQuery.in("status", statuses);

    const { count: total, error: countError } = await countQuery;
    if (countError) throw countError;

    let dataQuery = adminClient
      .from("appointments")
      .select(
        "id, public_id, status, start_time, end_time, notes, created_at, customers(id, name, phone), services(public_id, name, duration_minutes, price), employees(public_id, name)"
      )
      .eq("salon_id", profile.salon_id)
      .is("deleted_at", null)
      .gte("start_time", gte)
      .lt("start_time", lt)
      .order("start_time", { ascending: true });

    if (effectiveEmployeeId) dataQuery = dataQuery.eq("employee_id", effectiveEmployeeId);
    if (customer_id) dataQuery = dataQuery.eq("customer_id", customer_id);
    if (statuses.length === 1) dataQuery = dataQuery.eq("status", statuses[0]);
    if (statuses.length > 1) dataQuery = dataQuery.in("status", statuses);

    const { data, error: dataError } = await dataQuery;
    if (dataError) throw dataError;

    const appointments = ((data ?? []) as unknown as RawAppointmentRow[]).map((row) => ({
      id: row.id,
      public_id: row.public_id,
      status: row.status as AppointmentStatus,
      start_time: row.start_time,
      end_time: row.end_time,
      notes: row.notes,
      created_at: row.created_at,
      customer: row.customers,
      service: {
        id: row.services.public_id,
        name: row.services.name,
        duration_minutes: row.services.duration_minutes,
        price: row.services.price / 100,
      },
      employee: {
        id: row.employees.public_id,
        name: row.employees.name,
      },
    }));

    const response: CalendarAppointmentsResponse = {
      range_start,
      range_end,
      total: total ?? 0,
      appointments,
    };

    return NextResponse.json(response);
  } catch {
    return NextResponse.json({ error: "internal_error" }, { status: 500 });
  }
}
