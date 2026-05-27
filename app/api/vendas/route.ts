// app/api/vendas/route.ts
import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { createServerClient, createServiceRoleClient } from "@/lib/supabase/server";

const ALLOWED_ROLES = ["admin", "receptionist"] as const;

const ListVendasSchema = z.object({
  start: z.string().datetime(),
  end: z.string().datetime(),
  page: z.coerce.number().int().min(1).optional().default(1),
  pageSize: z.coerce.number().int().min(1).max(1000).optional().default(20),
  payment_method: z.string().optional(),
  customer_search: z.string().optional(),
  employee_id: z.string().uuid().optional(),
});

async function getAuthenticatedProfile() {
  const supabase = await createServerClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) return { unauthorized: true as const };

  const adminClient = createServiceRoleClient();
  const { data: profile, error: profileError } = await adminClient
    .from("profiles")
    .select("role, salon_id")
    .eq("user_id", user.id)
    .maybeSingle<{ role: string; salon_id: string }>();

  if (profileError || !profile) return { unauthorized: true as const };
  if (!(ALLOWED_ROLES as readonly string[]).includes(profile.role)) {
    return { unauthorized: false as const, forbidden: true as const, profile };
  }
  return { unauthorized: false as const, forbidden: false as const, profile };
}

export async function GET(request: NextRequest) {
  const auth = await getAuthenticatedProfile();
  if (auth.unauthorized) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (auth.forbidden) return NextResponse.json({ error: "forbidden" }, { status: 403 });

  const { searchParams } = new URL(request.url);

  const now = new Date();
  const defaultStart = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();
  const defaultEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999).toISOString();

  const parsed = ListVendasSchema.safeParse({
    start: searchParams.get("start") ?? defaultStart,
    end: searchParams.get("end") ?? defaultEnd,
    page: searchParams.get("page") ?? 1,
    pageSize: searchParams.get("pageSize") ?? 20,
    payment_method: searchParams.get("payment_method") ?? undefined,
    customer_search: searchParams.get("customer_search") ?? undefined,
    employee_id: searchParams.get("employee_id") ?? undefined,
  });
  if (!parsed.success) {
    return NextResponse.json({ error: "validation_error" }, { status: 400 });
  }

  const { start, end, page, pageSize, payment_method, customer_search, employee_id } = parsed.data;
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;
  const adminClient = createServiceRoleClient();
  const salonId = auth.profile.salon_id;

  // Resolve employee filter: get ticket IDs that have items from this employee
  let allowedByEmployeeIds: string[] | null = null;
  if (employee_id) {
    const { data: itemRows } = await adminClient
      .from("cashier_ticket_items")
      .select("cashier_ticket_id")
      .eq("salon_id", salonId)
      .eq("executor_employee_id", employee_id)
      .is("deleted_at", null)
      .returns<{ cashier_ticket_id: string }[]>();
    allowedByEmployeeIds = [...new Set((itemRows ?? []).map((r) => r.cashier_ticket_id))];
  }

  // Resolve customer search filter: find customer IDs matching the search text
  let allowedByCustomerIds: string[] | null = null;
  if (customer_search?.trim()) {
    const { data: customerRows } = await adminClient
      .from("customers")
      .select("id")
      .eq("salon_id", salonId)
      .ilike("name", `%${customer_search.trim()}%`)
      .returns<{ id: string }[]>();
    allowedByCustomerIds = (customerRows ?? []).map((r) => r.id);
  }

  type VendaRow = {
    id: string;
    public_id: number;
    customer_id: string | null;
    total_amount: number;
    close_time: string;
    payment_method: string | null;
  };

  let query = adminClient
    .from("cashier_tickets")
    .select("id, public_id, customer_id, total_amount, close_time, payment_method", { count: "exact" })
    .eq("salon_id", salonId)
    .eq("status", "finalizada")
    .gte("close_time", start)
    .lte("close_time", end)
    .is("deleted_at", null);

  if (payment_method) {
    query = query.ilike("payment_method", payment_method);
  }
  if (allowedByEmployeeIds !== null) {
    if (allowedByEmployeeIds.length === 0) {
      return NextResponse.json({ vendas: [], total: 0, page, pageSize });
    }
    query = query.in("id", allowedByEmployeeIds);
  }
  if (allowedByCustomerIds !== null) {
    if (allowedByCustomerIds.length === 0) {
      return NextResponse.json({ vendas: [], total: 0, page, pageSize });
    }
    query = query.in("customer_id", allowedByCustomerIds);
  }

  const { data: vendasData, error: vendasError, count } = await query
    .order("close_time", { ascending: false })
    .range(from, to)
    .returns<VendaRow[]>();

  if (vendasError) {
    console.error("[GET /api/vendas] cashier_tickets error:", vendasError);
    return NextResponse.json({ error: "internal_error", details: vendasError.message }, { status: 500 });
  }

  const ticketIds = (vendasData ?? []).map((v) => v.id);

  // Fetch employee names per ticket via items
  const ticketEmployeeMap = new Map<string, string[]>();
  if (ticketIds.length > 0) {
    const { data: itemsData } = await adminClient
      .from("cashier_ticket_items")
      .select("cashier_ticket_id, executor_employee_id")
      .in("cashier_ticket_id", ticketIds)
      .is("deleted_at", null)
      .returns<{ cashier_ticket_id: string; executor_employee_id: string | null }[]>();

    const employeeIds = [...new Set((itemsData ?? []).map((i) => i.executor_employee_id).filter(Boolean) as string[])];

    const employeeNameMap = new Map<string, string>();
    if (employeeIds.length > 0) {
      const { data: empData } = await adminClient
        .from("employees")
        .select("id, name")
        .in("id", employeeIds)
        .returns<{ id: string; name: string }[]>();
      for (const e of empData ?? []) employeeNameMap.set(e.id, e.name);
    }

    for (const item of itemsData ?? []) {
      if (!item.executor_employee_id) continue;
      const name = employeeNameMap.get(item.executor_employee_id);
      if (!name) continue;
      const arr = ticketEmployeeMap.get(item.cashier_ticket_id) ?? [];
      if (!arr.includes(name)) arr.push(name);
      ticketEmployeeMap.set(item.cashier_ticket_id, arr);
    }
  }

  // Fetch customer names
  const customerIds = Array.from(new Set((vendasData ?? []).map((v) => v.customer_id).filter(Boolean) as string[]));
  const customersMap = new Map<string, string>();
  if (customerIds.length > 0) {
    const { data: customersData } = await adminClient
      .from("customers")
      .select("id, name")
      .in("id", customerIds)
      .returns<{ id: string; name: string }[]>();
    for (const c of customersData ?? []) customersMap.set(c.id, c.name);
  }

  const vendas = (vendasData ?? []).map((v) => ({
    id: v.id,
    publicId: v.public_id,
    vndNumber: `VND-${String(v.public_id).padStart(3, "0")}`,
    totalAmount: v.total_amount,
    closeTime: v.close_time,
    customerName: v.customer_id ? (customersMap.get(v.customer_id) ?? null) : null,
    paymentMethod: v.payment_method,
    employeeNames: ticketEmployeeMap.get(v.id) ?? [],
  }));

  return NextResponse.json({ vendas, total: count ?? 0, page, pageSize });
}
