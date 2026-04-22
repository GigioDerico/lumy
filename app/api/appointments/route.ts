import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { createServerClient, createServiceRoleClient } from "@/lib/supabase/server";

const LIMIT = 20;
const ALLOWED_ROLES = ["admin", "receptionist", "professional"] as const;

const QuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "date deve estar no formato YYYY-MM-DD")
    .optional(),
  employee_id: z.string().uuid("employee_id inválido").optional(),
  customer_id: z.string().uuid("customer_id inválido").optional(),
  status: z.enum(["Confirmado", "Pendente", "Finalizado", "Cancelado"]).optional(),
});

function getDateBoundsUTC(date: string): { gte: string; lt: string } {
  const dayStart = new Date(`${date}T00:00:00-03:00`);
  const dayEnd = new Date(dayStart.getTime() + 24 * 60 * 60 * 1000);
  return { gte: dayStart.toISOString(), lt: dayEnd.toISOString() };
}

type ProfileRow = { role: string; salon_id: string };

type RawAppointmentRow = {
  id: string;
  status: string;
  start_time: string;
  end_time: string;
  notes: string | null;
  created_at: string;
  customers: { id: string; name: string; phone: string | null };
  services: { id: string; name: string; duration_minutes: number; price: number };
  employees: { public_id: number; name: string };
};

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
  const { page, date, employee_id, customer_id, status } = parsed.data;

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
      if (effectiveEmployeeId) query = query.eq("employee_id", effectiveEmployeeId);
      if (customer_id) query = query.eq("customer_id", customer_id);
      if (status) query = query.eq("status", status);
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
        "id, status, start_time, end_time, notes, created_at, customers(id, name, phone), services(id, name, duration_minutes, price), employees(public_id, name)"
      )
    )
      .order("start_time", { ascending: false })
      .range(offset, offset + LIMIT - 1);

    if (queryError) throw queryError;

    const appointments = ((data ?? []) as unknown as RawAppointmentRow[]).map((row) => ({
      id: row.id,
      status: row.status,
      start_time: row.start_time,
      end_time: row.end_time,
      notes: row.notes,
      created_at: row.created_at,
      customer: row.customers,
      service: row.services,
      employee: { id: row.employees.public_id, name: row.employees.name },
    }));

    return NextResponse.json({ page, limit: LIMIT, total: total ?? 0, appointments });
  } catch {
    return NextResponse.json({ error: "internal_error" }, { status: 500 });
  }
}
