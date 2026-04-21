import { NextResponse } from "next/server";

import { createServerClient, createServiceRoleClient } from "@/lib/supabase/server";
import type { OpenCommand, OpenCommandsResponse } from "@/features/commands/types";

const ALLOWED_ROLES = ["admin", "receptionist"] as const;

type RawRow = {
  id: string;
  open_time: string;
  total_amount: number;
  customers: { id: string; name: string; phone: string | null } | null;
  cashier_ticket_items: { id: string }[];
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

  try {
    const { data, error: queryError } = await adminClient
      .from("cashier_tickets")
      .select(
        `
        id,
        open_time,
        total_amount,
        customers!customer_id ( id, name, phone ),
        cashier_ticket_items!cashier_ticket_id ( id )
      `
      )
      .eq("salon_id", profile.salon_id)
      .eq("is_paid", false)
      .is("deleted_at", null)
      .order("open_time", { ascending: false });

    if (queryError) throw queryError;

    const open_commands: OpenCommand[] = ((data as unknown as RawRow[]) ?? []).map((row) => ({
      id: row.id,
      open_time: row.open_time,
      total_amount: row.total_amount / 100,
      customer: row.customers ?? null,
      items_count: row.cashier_ticket_items.length,
    }));

    const response: OpenCommandsResponse = {
      count: open_commands.length,
      open_commands,
    };

    return NextResponse.json(response);
  } catch {
    return NextResponse.json({ error: "internal_error" }, { status: 500 });
  }
}
