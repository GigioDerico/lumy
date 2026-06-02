// app/api/cashier/session-commands/route.ts
import { NextResponse } from "next/server";

import type { OpenCommand, OpenCommandsResponse } from "@/features/commands/types";
import { createServerClient, createServiceRoleClient } from "@/lib/supabase/server";

const ALLOWED_ROLES = ["admin", "receptionist"] as const;

type ProfileRow = {
  role: string;
  salon_id: string;
};

async function getAuthenticatedProfile() {
  const supabase = await createServerClient();
  const { data: { user }, error: sessionError } = await supabase.auth.getUser();

  if (sessionError || !user) {
    return { profile: null, unauthorized: true as const, forbidden: false as const };
  }

  const adminClient = createServiceRoleClient();
  const { data: profile, error: profileError } = await adminClient
    .from("profiles")
    .select("role, salon_id")
    .eq("user_id", user.id)
    .maybeSingle<ProfileRow>();

  if (profileError || !profile) {
    return { profile: null, unauthorized: true as const, forbidden: false as const };
  }

  if (!(ALLOWED_ROLES as readonly string[]).includes(profile.role)) {
    return { profile, unauthorized: false as const, forbidden: true as const };
  }

  return { profile, unauthorized: false as const, forbidden: false as const };
}

export async function GET() {
  const auth = await getAuthenticatedProfile();
  if (auth.unauthorized) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  if (auth.forbidden) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }
  if (!auth.profile) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const adminClient = createServiceRoleClient();

  try {
    // Buscar a sessão de caixa ativa ou última fechada
    const { data: sessionRow } = await adminClient
      .from("cashier_day_sessions")
      .select("id, closed_at")
      .eq("salon_id", auth.profile.salon_id)
      .order("business_date", { ascending: false })
      .order("opened_at", { ascending: false })
      .limit(1)
      .maybeSingle<{ id: string; closed_at: string | null }>();

    if (!sessionRow) {
      return NextResponse.json({ open_commands: [], count: 0 } as OpenCommandsResponse);
    }

    const isSessionOpen = sessionRow.closed_at == null;

    const baseSelect = `
        id,
        public_id,
        status,
        customer:customers!cashier_tickets_customer_id_fkey(id, name, phone),
        open_time,
        close_time,
        total_amount,
        items:cashier_ticket_items(count)
      ` as const;

    // Caixa aberto: listar comandas ainda abertas (para fechar pelo caixa).
    // Caixa fechado: histórico das comandas pagas naquela sessão.
    const query = isSessionOpen
      ? adminClient
          .from("cashier_tickets")
          .select(baseSelect)
          .eq("salon_id", auth.profile.salon_id)
          .eq("is_paid", false)
          .in("status", ["em_aberto", "em_atendimento"])
          .is("deleted_at", null)
          .order("open_time", { ascending: true })
      : adminClient
          .from("cashier_tickets")
          .select(baseSelect)
          .eq("salon_id", auth.profile.salon_id)
          .eq("cashier_day_session_id", sessionRow.id)
          .eq("is_paid", true)
          .is("deleted_at", null)
          .order("close_time", { ascending: false });

    const { data: commands, error } = await query;

    if (error) throw error;

    const openCommands: OpenCommand[] = (commands ?? []).map((cmd: Record<string, unknown>) => ({
      id: String(cmd.id),
      status: String(cmd.status),
        customer: cmd.customer && typeof cmd.customer === "object" && cmd.customer !== null
        ? {
            id: String((cmd.customer as Record<string, unknown>).id ?? ""),
            name: String((cmd.customer as Record<string, unknown>).name ?? ""),
            phone: String((cmd.customer as Record<string, unknown>).phone ?? "") || null,
          }
        : null,
      open_time: String(cmd.open_time),
      total_amount: Math.round(Number(cmd.total_amount)) / 100,
      items_count: Number((cmd.items as [{ count: number }])?.[0]?.count ?? 0),
    }));

    const response: OpenCommandsResponse = {
      open_commands: openCommands,
      count: openCommands.length,
    };

    return NextResponse.json(response, { status: 200 });
  } catch (err: unknown) {
    console.error("[session-commands] Error:", err);
    return NextResponse.json({ error: "internal_error", details: String(err) }, { status: 500 });
  }
}
