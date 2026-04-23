import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { createServerClient, createServiceRoleClient } from "@/lib/supabase/server";
import type { StaffServiceItem, StaffServicesTodayResponse } from "@/features/commands/types";

const ParamsSchema = z.object({
  id: z.coerce.number().int().min(1, "id de funcionário inválido"),
});

type RawItem = {
  id: string;
  cashier_ticket_id: string;
  price: number | null;
  created_at: string;
  services: { name: string } | null;
  cashier_tickets: { customers: { name: string } | null } | null;
};

function getSpToday(): { date: string; dayStart: Date; dayEnd: Date } {
  const now = new Date();
  const spDate = new Date(now.getTime() - 3 * 60 * 60 * 1000);
  const date = spDate.toISOString().slice(0, 10);
  const dayStart = new Date(`${date}T00:00:00-03:00`);
  const dayEnd = new Date(dayStart.getTime() + 24 * 60 * 60 * 1000);
  return { date, dayStart, dayEnd };
}

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const supabase = await createServerClient();
  const {
    data: { user },
    error: sessionError,
  } = await supabase.auth.getUser();

  if (sessionError || !user) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const parsed = ParamsSchema.safeParse({ id: (await params).id });
  if (!parsed.success) {
    return NextResponse.json(
      { error: "validation_error", details: "id de funcionário inválido" },
      { status: 400 }
    );
  }
  const { id: employeePublicId } = parsed.data;

  const adminClient = createServiceRoleClient();

  const { data: profile, error: profileError } = await adminClient
    .from("profiles")
    .select("role, salon_id")
    .eq("user_id", user.id)
    .maybeSingle<{ role: string; salon_id: string }>();

  if (profileError || !profile) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const { data: employee, error: employeeError } = await adminClient
    .from("employees")
    .select("id, name, user_id")
    .eq("public_id", employeePublicId)
    .eq("salon_id", profile.salon_id)
    .is("deleted_at", null)
    .maybeSingle<{ id: string; name: string; user_id: string | null }>();

  if (employeeError || !employee) {
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  }

  if (profile.role === "professional" && employee.user_id !== user.id) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  try {
    const { date, dayStart, dayEnd } = getSpToday();

    const { data, error: queryError } = await adminClient
      .from("cashier_ticket_items")
      .select(
        `
        id,
        cashier_ticket_id,
        price,
        created_at,
        services!service_id ( name ),
        cashier_tickets!cashier_ticket_id ( customers!customer_id ( name ) )
      `
      )
      .eq("employee_id", employee.id)
      .gte("created_at", dayStart.toISOString())
      .lt("created_at", dayEnd.toISOString())
      .is("deleted_at", null)
      .order("created_at", { ascending: true });

    if (queryError) throw queryError;

    const items = ((data as unknown as RawItem[]) ?? []).map((row): StaffServiceItem => ({
      id: row.id,
      comanda_id: row.cashier_ticket_id,
      service_name: row.services?.name ?? "",
      customer_name: row.cashier_tickets?.customers?.name ?? "",
      price: (row.price ?? 0) / 100,
      created_at: row.created_at,
    }));

    const total_value = items.reduce((sum, item) => sum + item.price, 0);

    const response: StaffServicesTodayResponse = {
      employee_id: employeePublicId,
      employee_name: employee.name,
      date,
      services: items,
      total_services: items.length,
      total_value: Math.round(total_value * 100) / 100,
    };

    return NextResponse.json(response);
  } catch {
    return NextResponse.json({ error: "internal_error" }, { status: 500 });
  }
}
