import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import type { EmployeeCommissionSummaryResponse } from "@/features/finance/types";
import { createServerClient, createServiceRoleClient } from "@/lib/supabase/server";

const ALLOWED_ROLES = ["admin", "receptionist"] as const;

const ParamsSchema = z.object({
  employee_id: z.coerce.number().int().min(1, "employee_id inválido"),
});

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
    period: z.enum(["day", "week", "month"]).optional(),
  })
  .refine((value) => Boolean(value.from) === Boolean(value.to), {
    message: "from e to devem ser informados juntos",
  });

type ProfileRow = {
  role: string;
  salon_id: string;
};

type RpcBreakdown = {
  service_id: number;
  service_name: string;
  count: number;
  total_value_cents: number;
  commission_rate: number;
  commission_earned_cents: number;
};

type RpcOkData = {
  employee_id: number;
  employee_name: string;
  period: { from: string; to: string };
  total_commission_cents: number;
  services_count: number;
  breakdown_by_service: RpcBreakdown[];
  advances_approved_cents: number;
  advances_pending_cents: number;
  net_amount_due_cents: number;
  paid: boolean;
  calculated_at: string;
};

type RpcResult =
  | { status: "ok"; data: RpcOkData }
  | { status: "not_found" }
  | { status: "invalid_period" }
  | { status: "invalid_employee_id" };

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

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ employee_id: string }> }
) {
  const parsedParams = ParamsSchema.safeParse(await params);
  if (!parsedParams.success) {
    return NextResponse.json(
      { error: "validation_error", details: parsedParams.error.issues[0]?.message },
      { status: 400 }
    );
  }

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
      "get_employee_commission_summary",
      {
        p_salon_id: auth.profile.salon_id,
        p_employee_public_id: parsedParams.data.employee_id,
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

    switch (result.status) {
      case "ok": {
        const response: EmployeeCommissionSummaryResponse = {
          employee_id: result.data.employee_id,
          employee_name: result.data.employee_name,
          period: {
            from: result.data.period.from,
            to: result.data.period.to,
          },
          total_commission: centsToReais(result.data.total_commission_cents),
          services_count: result.data.services_count,
          breakdown_by_service: (result.data.breakdown_by_service ?? []).map((row) => ({
            service_id: row.service_id,
            service_name: row.service_name,
            count: row.count,
            total_value: centsToReais(row.total_value_cents),
            commission_rate: Number(row.commission_rate),
            commission_earned: centsToReais(row.commission_earned_cents),
          })),
          advances_approved: centsToReais(result.data.advances_approved_cents),
          advances_pending: centsToReais(result.data.advances_pending_cents),
          net_amount_due: centsToReais(result.data.net_amount_due_cents),
          paid: result.data.paid,
          calculated_at: result.data.calculated_at,
        };

        return NextResponse.json(response, { status: 200 });
      }
      case "not_found":
        return NextResponse.json({ error: "employee_not_found" }, { status: 404 });
      case "invalid_employee_id":
      case "invalid_period":
        return NextResponse.json(
          { error: "validation_error", details: "período ou colaborador inválido" },
          { status: 400 }
        );
      default:
        return NextResponse.json({ error: "internal_error" }, { status: 500 });
    }
  } catch {
    return NextResponse.json({ error: "internal_error" }, { status: 500 });
  }
}
