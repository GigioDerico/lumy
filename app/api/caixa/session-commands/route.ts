import { NextResponse } from "next/server";

import { createServerClient, createServiceRoleClient } from "@/lib/supabase/server";

const ALLOWED_ROLES = ["admin", "receptionist"] as const;

type RawRow = {
  id: string;
  open_time: string;
  close_time: string | null;
  total_amount: number;
  status: string;
  customers: { id: string; name: string; phone: string | null } | null;
  cashier_ticket_items: { id: string; deleted_at: string | null }[];
};

export async function GET() {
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

  // Início do dia de hoje no fuso de São Paulo (UTC-3)
  const nowSP = new Date(Date.now() - 3 * 60 * 60 * 1000);
  const todaySP = nowSP.toISOString().slice(0, 10);
  const todayStartUTC = new Date(`${todaySP}T03:00:00.000Z`).toISOString();

  try {
    const { data, error: queryError } = await adminClient
      .from("cashier_tickets")
      .select(
        `
        id,
        open_time,
        close_time,
        total_amount,
        status,
        customers!customer_id ( id, name, phone ),
        cashier_ticket_items!cashier_ticket_id ( id, deleted_at )
      `
      )
      .eq("salon_id", profile.salon_id)
      .is("deleted_at", null)
      .eq("is_paid", true)
      .gte("close_time", todayStartUTC)
      .order("close_time", { ascending: false });

    if (queryError) throw queryError;

    const commands = ((data as unknown as RawRow[]) ?? []).map((row) => ({
      id: row.id,
      open_time: row.open_time,
      close_time: row.close_time,
      total_amount: row.total_amount / 100,
      status: row.status ?? "finalizada",
      customer: row.customers ?? null,
      items_count: row.cashier_ticket_items.filter((item) => item.deleted_at === null).length,
    }));

    return NextResponse.json({ count: commands.length, commands });
  } catch {
    return NextResponse.json({ error: "internal_error" }, { status: 500 });
  }
}
