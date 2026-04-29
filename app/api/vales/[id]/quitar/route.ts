// app/api/vales/[id]/quitar/route.ts
import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { createServerClient, createServiceRoleClient } from "@/lib/supabase/server";

const ALLOWED_ROLES = ["admin", "receptionist"] as const;

const QuitarValeSchema = z.object({
  settlementType: z.enum(["manual", "commission"]),
});

async function getAuthenticatedProfile() {
  const supabase = await createServerClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) return { unauthorized: true as const };

  const adminClient = createServiceRoleClient();
  const { data: profile, error: profileError } = await adminClient
    .from("profiles")
    .select("role, salon_id, user_id")
    .eq("user_id", user.id)
    .maybeSingle<{ role: string; salon_id: string; user_id: string }>();

  if (profileError || !profile) return { unauthorized: true as const };
  if (!(ALLOWED_ROLES as readonly string[]).includes(profile.role)) {
    return { unauthorized: false as const, forbidden: true as const, profile };
  }
  return { unauthorized: false as const, forbidden: false as const, profile };
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await getAuthenticatedProfile();
  if (auth.unauthorized) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (auth.forbidden) return NextResponse.json({ error: "forbidden" }, { status: 403 });

  const { id } = await params;

  const idResult = z.string().uuid().safeParse(id);
  if (!idResult.success) {
    return NextResponse.json({ error: "invalid_id" }, { status: 400 });
  }

  const body = (await request.json().catch(() => null)) as unknown;
  const parsed = QuitarValeSchema.safeParse(body ?? {});
  if (!parsed.success) {
    return NextResponse.json({ error: "validation_error" }, { status: 400 });
  }

  const adminClient = createServiceRoleClient();

  type ValeRow = {
    id: string;
    status: string;
    amount: number;
    employee_id: string;
  };

  const { data: vale, error: findError } = await adminClient
    .from("employee_advances")
    .select("id, status, amount, employee_id")
    .eq("id", idResult.data)
    .eq("salon_id", auth.profile.salon_id)
    .maybeSingle<ValeRow>();

  if (findError || !vale) {
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  }

  if (vale.status === "quitado") {
    return NextResponse.json({ error: "already_settled" }, { status: 409 });
  }

  const now = new Date().toISOString();

  const { error: updateError } = await adminClient
    .from("employee_advances")
    .update({
      status: "quitado",
      settlement_type: parsed.data.settlementType,
      settled_at: now,
      settled_by: auth.profile.user_id,
    })
    .eq("id", idResult.data);

  if (updateError) return NextResponse.json({ error: "internal_error" }, { status: 500 });

  if (parsed.data.settlementType === "commission") {
    const { error: commError } = await adminClient.from("employee_commissions").insert({
      salon_id: auth.profile.salon_id,
      employee_id: vale.employee_id,
      cashier_ticket_id: null,
      cashier_ticket_item_id: null,
      amount: -vale.amount,
      commission_rate_snapshot: 0,
    });
    if (commError) return NextResponse.json({ error: "commission_insert_failed" }, { status: 500 });
  }

  await adminClient.from("financial_audit_log").insert({
    salon_id: auth.profile.salon_id,
    user_id: auth.profile.user_id,
    action: "employee_advance.settle",
    entity_type: "employee_advance",
    entity_id: vale.id,
    amount_before: vale.amount,
    amount_after: 0,
  });

  return NextResponse.json({ ok: true });
}
