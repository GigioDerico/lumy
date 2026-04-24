import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import type { CommissionsSummaryResponse } from "@/features/finance/types";
import { createServerClient, createServiceRoleClient } from "@/lib/supabase/server";

const ALLOWED_ROLES = ["admin"] as const;

const QuerySchema = z
  .object({
    from: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "from deve estar em YYYY-MM-DD")
      .optional(),
    to: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "to deve estar em YYYY-MM-DD")
      .optional(),
    period: z.enum(["day", "week", "month", "all"]).optional(),
  })
  .refine((value) => Boolean(value.from) === Boolean(value.to), {
    message: "from e to devem ser informados juntos",
  })
  .refine((value) => !value.from || !value.to || value.from <= value.to, {
    message: "from deve ser menor ou igual a to",
  });

type ProfileRow = {
  role: string;
  salon_id: string;
};

type RpcCommissionItem = {
  employee_id: number;
  employee_name: string;
  total_commission_cents: number;
  services_count: number;
  advances_cents: number;
  net_due_cents: number;
  paid: boolean;
};

type RpcOkData = {
  period: "day" | "week" | "month" | "all";
  from: string;
  to: string;
  commissions: RpcCommissionItem[];
  total_commissions_cents: number;
  total_paid_cents: number;
  total_pending_cents: number;
};

type RpcResult = { status: "ok"; data: RpcOkData } | { status: "invalid_period" };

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

export async function GET(request: NextRequest) {
  const parsedQuery = QuerySchema.safeParse(
    Object.fromEntries(request.nextUrl.searchParams.entries())
  );
  if (!parsedQuery.success) {
    return NextResponse.json(
      { error: "validation_error", details: parsedQuery.error.issues[0]?.message },
      { status: 400 }
    );
  }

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
    const { data: rawResult, error: rpcError } = await adminClient.rpc(
      "get_commissions_summary",
      {
        p_salon_id: auth.profile.salon_id,
        p_from: parsedQuery.data.from ?? null,
        p_to: parsedQuery.data.to ?? null,
        p_period: parsedQuery.data.period ?? null,
      }
    );

    if (rpcError) throw rpcError;

    const result = rawResult as RpcResult | null;
    if (!result) {
      return NextResponse.json({ error: "internal_error" }, { status: 500 });
    }

    if (result.status === "invalid_period") {
      return NextResponse.json(
        { error: "validation_error", details: "período inválido" },
        { status: 400 }
      );
    }

    const response: CommissionsSummaryResponse = {
      period: result.data.period,
      from: result.data.from,
      to: result.data.to,
      commissions: (result.data.commissions ?? []).map((row) => ({
        employee_id: row.employee_id,
        employee_name: row.employee_name,
        total_commission: centsToReais(row.total_commission_cents),
        services_count: row.services_count,
        advances: centsToReais(row.advances_cents),
        net_due: centsToReais(row.net_due_cents),
        paid: row.paid,
      })),
      total_commissions: centsToReais(result.data.total_commissions_cents),
      total_paid: centsToReais(result.data.total_paid_cents),
      total_pending: centsToReais(result.data.total_pending_cents),
    };

    return NextResponse.json(response, { status: 200 });
  } catch {
    return NextResponse.json({ error: "internal_error" }, { status: 500 });
  }
}
