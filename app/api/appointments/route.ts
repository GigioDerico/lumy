import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { createServerClient, createServiceRoleClient } from "@/lib/supabase/server";
import type { CreatedAppointment } from "@/features/appointments/types";

const LIMIT = 20;
const ALLOWED_ROLES = ["admin", "receptionist", "professional"] as const;

const QuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "date deve estar no formato YYYY-MM-DD")
    .optional(),
  range_start: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "range_start deve estar no formato YYYY-MM-DD")
    .optional(),
  range_end: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "range_end deve estar no formato YYYY-MM-DD")
    .optional(),
  employee_id: z.string().uuid("employee_id inválido").optional(),
  customer_id: z.string().uuid("customer_id inválido").optional(),
  status: z
    .string()
    .refine((value) => value.split(",").every((item) =>
      ["Confirmado", "Pendente", "Finalizado", "Cancelado"].includes(item)
    ))
    .optional(),
});

const CreateAppointmentSchema = z.object({
  customer_id: z.string().uuid("customer_id inválido"),
  service_id: z.coerce.number().int().min(1, "service_id inválido"),
  employee_id: z.coerce.number().int().min(1, "employee_id inválido"),
  start_time: z.string().datetime({ offset: true, message: "start_time deve ser ISO 8601 válido" }),
  status: z.enum(["Confirmado", "Pendente", "Finalizado", "Cancelado"]).optional().default("Pendente"),
  notes: z.string().optional().nullable(),
});

function getDateBoundsUTC(date: string): { gte: string; lt: string } {
  const dayStart = new Date(`${date}T00:00:00-03:00`);
  const dayEnd = new Date(dayStart.getTime() + 24 * 60 * 60 * 1000);
  return { gte: dayStart.toISOString(), lt: dayEnd.toISOString() };
}

function getDateRangeBoundsUTC(
  rangeStart: string,
  rangeEnd: string
): { gte: string; lt: string } {
  const start = new Date(`${rangeStart}T00:00:00-03:00`);
  const endExclusive = new Date(`${rangeEnd}T00:00:00-03:00`);
  endExclusive.setUTCDate(endExclusive.getUTCDate() + 1);
  return { gte: start.toISOString(), lt: endExclusive.toISOString() };
}

type ProfileRow = { role: string; salon_id: string };
type CreateProfileRow = { role: string; salon_id: string; is_active: boolean };
type CustomerLookupRow = { id: string };
type ServiceLookupRow = { id: string; duration_minutes: number };
type EmployeeLookupRow = { id: string; public_id: number };
type OwnEmployeeRow = { public_id: number };
type ConflictRow = { id: string };
type CreatedAppointmentRow = {
  public_id: number;
  status: "Confirmado" | "Pendente" | "Finalizado" | "Cancelado";
  start_time: string;
  end_time: string;
  notes: string | null;
  created_at: string;
};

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
  const parsedBody = CreateAppointmentSchema.safeParse(rawBody ?? {});
  if (!parsedBody.success) {
    return NextResponse.json(
      { error: "validation_error", details: parsedBody.error.issues[0]?.message },
      { status: 400 }
    );
  }
  const payload = parsedBody.data;

  const adminClient = createServiceRoleClient();
  const { data: profile, error: profileError } = await adminClient
    .from("profiles")
    .select("role, salon_id, is_active")
    .eq("user_id", user.id)
    .maybeSingle<CreateProfileRow>();

  if (profileError || !profile || !profile.is_active) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  if (!(ALLOWED_ROLES as readonly string[]).includes(profile.role)) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  const { data: customer, error: customerError } = await adminClient
    .from("customers")
    .select("id")
    .eq("id", payload.customer_id)
    .eq("salon_id", profile.salon_id)
    .is("deleted_at", null)
    .maybeSingle<CustomerLookupRow>();

  if (customerError) {
    return NextResponse.json({ error: "internal_error" }, { status: 500 });
  }
  if (!customer) {
    return NextResponse.json({ error: "customer_not_found" }, { status: 404 });
  }

  const { data: service, error: serviceError } = await adminClient
    .from("services")
    .select("id, duration_minutes")
    .eq("public_id", payload.service_id)
    .eq("salon_id", profile.salon_id)
    .is("deleted_at", null)
    .maybeSingle<ServiceLookupRow>();

  if (serviceError) {
    return NextResponse.json({ error: "internal_error" }, { status: 500 });
  }
  if (!service) {
    return NextResponse.json({ error: "service_not_found" }, { status: 404 });
  }

  const { data: employee, error: employeeError } = await adminClient
    .from("employees")
    .select("id, public_id")
    .eq("public_id", payload.employee_id)
    .eq("salon_id", profile.salon_id)
    .is("deleted_at", null)
    .maybeSingle<EmployeeLookupRow>();

  if (employeeError) {
    return NextResponse.json({ error: "internal_error" }, { status: 500 });
  }
  if (!employee) {
    return NextResponse.json({ error: "employee_not_found" }, { status: 404 });
  }

  if (profile.role === "professional") {
    const { data: ownEmployee, error: ownEmployeeError } = await adminClient
      .from("employees")
      .select("public_id")
      .eq("user_id", user.id)
      .eq("salon_id", profile.salon_id)
      .is("deleted_at", null)
      .maybeSingle<OwnEmployeeRow>();

    if (ownEmployeeError) {
      return NextResponse.json({ error: "internal_error" }, { status: 500 });
    }

    if (!ownEmployee || ownEmployee.public_id !== payload.employee_id) {
      return NextResponse.json({ error: "forbidden" }, { status: 403 });
    }
  }

  try {
    const startTime = new Date(payload.start_time);
    const startTimeIso = startTime.toISOString();
    const endTimeIso = new Date(
      startTime.getTime() + service.duration_minutes * 60 * 1000
    ).toISOString();

    const { data: conflicts, error: conflictError } = await adminClient
      .from("appointments")
      .select("id")
      .eq("employee_id", employee.id)
      .eq("salon_id", profile.salon_id)
      .is("deleted_at", null)
      .neq("status", "Cancelado")
      .lt("start_time", endTimeIso)
      .gt("end_time", startTimeIso)
      .limit(1)
      .returns<ConflictRow[]>();

    if (conflictError) {
      throw conflictError;
    }

    if (conflicts && conflicts.length > 0) {
      return NextResponse.json({ error: "appointment_conflict" }, { status: 409 });
    }

    const { data: createdAppointment, error: insertError } = await adminClient
      .from("appointments")
      .insert({
        salon_id: profile.salon_id,
        customer_id: payload.customer_id,
        service_id: service.id,
        employee_id: employee.id,
        status: payload.status,
        start_time: startTimeIso,
        end_time: endTimeIso,
        notes: payload.notes ?? null,
      })
      .select("public_id, status, start_time, end_time, notes, created_at")
      .maybeSingle<CreatedAppointmentRow>();

    if (insertError) {
      throw insertError;
    }

    if (!createdAppointment) {
      return NextResponse.json({ error: "internal_error" }, { status: 500 });
    }

    const response: CreatedAppointment = {
      id: Number(createdAppointment.public_id),
      customer_id: payload.customer_id,
      service_id: payload.service_id,
      employee_id: payload.employee_id,
      status: createdAppointment.status,
      start_time: createdAppointment.start_time,
      end_time: createdAppointment.end_time,
      notes: createdAppointment.notes,
      created_at: createdAppointment.created_at,
    };

    return NextResponse.json(response, { status: 201 });
  } catch {
    return NextResponse.json({ error: "internal_error" }, { status: 500 });
  }
}

export async function GET(request: NextRequest) {
  // 1. Auth
  const supabase = await createServerClient();
  const {
    data: { user },
    error: sessionError,
  } = await supabase.auth.getUser();
  if (sessionError || !user) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  // 2. Parse query params
  const sp = request.nextUrl.searchParams;
  const parsed = QuerySchema.safeParse({
    page: sp.get("page") ?? undefined,
    date: sp.get("date") ?? undefined,
    range_start: sp.get("range_start") ?? undefined,
    range_end: sp.get("range_end") ?? undefined,
    employee_id: sp.get("employee_id") ?? undefined,
    customer_id: sp.get("customer_id") ?? undefined,
    status: sp.get("status") ?? undefined,
  });
  if (!parsed.success) {
    return NextResponse.json(
      { error: "validation_error", details: parsed.error.issues[0]?.message },
      { status: 400 }
    );
  }
  const { page, date, range_start, range_end, employee_id, customer_id, status } =
    parsed.data;
  const statuses = status ? status.split(",") : [];

  if ((range_start && !range_end) || (!range_start && range_end)) {
    return NextResponse.json(
      { error: "validation_error", details: "range_start e range_end são obrigatórios juntos" },
      { status: 400 }
    );
  }
  if (range_start && range_end && range_end < range_start) {
    return NextResponse.json(
      { error: "validation_error", details: "range_end não pode ser anterior a range_start" },
      { status: 400 }
    );
  }

  // 3. Profile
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

  // 4. Professional role: force own employee_id
  let effectiveEmployeeId: string | undefined = employee_id;
  if (profile.role === "professional") {
    const { data: emp } = await adminClient
      .from("employees")
      .select("id")
      .eq("user_id", user.id)
      .eq("salon_id", profile.salon_id)
      .is("deleted_at", null)
      .maybeSingle<{ id: string }>();
    effectiveEmployeeId = emp?.id ?? undefined;
  }

  try {
    // 5. Shared filter builder
    const applyFilters = (
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      q: any
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    ): any => {
      let query = q
        .eq("salon_id", profile.salon_id)
        .is("deleted_at", null);
      if (date) {
        const { gte, lt } = getDateBoundsUTC(date);
        query = query.gte("start_time", gte).lt("start_time", lt);
      }
      if (range_start && range_end) {
        const { gte, lt } = getDateRangeBoundsUTC(range_start, range_end);
        query = query.gte("start_time", gte).lt("start_time", lt);
      }
      if (effectiveEmployeeId) query = query.eq("employee_id", effectiveEmployeeId);
      if (customer_id) query = query.eq("customer_id", customer_id);
      if (statuses.length === 1) query = query.eq("status", statuses[0]);
      if (statuses.length > 1) query = query.in("status", statuses);
      return query;
    };

    // 6. Count query
    const { count: total, error: countError } = await applyFilters(
      adminClient.from("appointments").select("id", { count: "exact", head: true })
    );
    if (countError) throw countError;

    // 7. Data query
    const offset = (page - 1) * LIMIT;
    const { data, error: queryError } = await applyFilters(
      adminClient.from("appointments").select(
        "id, public_id, status, start_time, end_time, notes, created_at, customers(id, name, phone), services(public_id, name, duration_minutes, price), employees(public_id, name)"
      )
    )
      .order("start_time", { ascending: false })
      .range(offset, offset + LIMIT - 1);

    if (queryError) throw queryError;

    const appointments = ((data ?? []) as unknown as RawAppointmentRow[]).map((row) => ({
      id: row.id,
      public_id: row.public_id,
      status: row.status,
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
      employee: { id: row.employees.public_id, name: row.employees.name },
    }));

    return NextResponse.json({ page, limit: LIMIT, total: total ?? 0, appointments });
  } catch {
    return NextResponse.json({ error: "internal_error" }, { status: 500 });
  }
}
