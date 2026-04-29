import { NextResponse } from "next/server";

import type { CashierSummaryTodayResponse } from "@/features/commands/types";
import { createServerClient, createServiceRoleClient } from "@/lib/supabase/server";

const ALLOWED_ROLES = ["admin", "receptionist"] as const;

type ProfileRow = {
  role: string;
  salon_id: string;
};

type RpcCashOpen = {
  amount_cents: number;
  opened_by: string;
  opened_at: string;
  closed_at: string | null;
  closed_by: string | null;
};

type RpcSummary = {
  dinheiro: number;
  pix: number;
  cartao: number;
  total: number;
  transactions_count: number;
};

type RpcExpenses = {
  vales_paid: number;
  other_expenses: number;
  withdrawals: number;
  total_expenses: number;
};

type RpcResponse = {
  date: string;
  session_id: string | null;
  cash_open: RpcCashOpen | null;
  summary_cents: RpcSummary;
  expenses_cents: RpcExpenses;
  expected_total_cents: number;
  actual_total_cents: number;
  difference_cents: number;
  closed: boolean;
};

const centsToReais = (cents: number) => Math.round(cents) / 100;

async function getAuthenticatedProfile() {
  const supabase = await createServerClient();
  const {
    data: { user },
    error: sessionError,
  } = await supabase.auth.getUser();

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
    const { data: raw, error: rpcError } = await adminClient.rpc("get_cashier_summary_today", {
      p_salon_id: auth.profile.salon_id,
    });

    if (rpcError) throw rpcError;

    const summary = raw as RpcResponse | null;
    if (!summary) {
      return NextResponse.json({ error: "internal_error" }, { status: 500 });
    }

    const response: CashierSummaryTodayResponse = {
      date: summary.date,
      session_id: summary.session_id,
      cash_open: summary.cash_open
        ? {
            amount: centsToReais(summary.cash_open.amount_cents),
            opened_by: summary.cash_open.opened_by,
            opened_at: summary.cash_open.opened_at,
            closed_at: summary.cash_open.closed_at,
            closed_by: summary.cash_open.closed_by,
          }
        : null,
      summary: {
        dinheiro: centsToReais(summary.summary_cents.dinheiro),
        pix: centsToReais(summary.summary_cents.pix),
        cartao: centsToReais(summary.summary_cents.cartao),
        total: centsToReais(summary.summary_cents.total),
        transactions_count: summary.summary_cents.transactions_count,
      },
      expenses: {
        vales_paid: centsToReais(summary.expenses_cents.vales_paid),
        other_expenses: centsToReais(summary.expenses_cents.other_expenses),
        withdrawals: centsToReais(summary.expenses_cents.withdrawals),
        total_expenses: centsToReais(summary.expenses_cents.total_expenses),
      },
      expected_total: centsToReais(summary.expected_total_cents),
      actual_total: centsToReais(summary.actual_total_cents),
      difference: centsToReais(summary.difference_cents),
      closed: summary.closed,
    };

    return NextResponse.json(response, { status: 200 });
  } catch (err: unknown) {
    console.error("[summary-today] RPC error:", err);
    return NextResponse.json({ error: "internal_error", details: String(err) }, { status: 500 });
  }
}
