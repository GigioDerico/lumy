import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { createServerClient, createServiceRoleClient } from "@/lib/supabase/server";

const ALLOWED_ROLES = ["admin", "receptionist"] as const;

const ReviewValeSchema = z.object({
  action: z.enum(["approve", "reject"]),
  rejectionReason: z.string().optional(),
  createExpense: z.boolean().optional().default(false),
  expenseCategory: z.enum(["Despesa Fixa", "Estoque", "Folha de Pagamento", "Marketing", "Manutenção", "Serviços"]).optional(),
  payNow: z.boolean().optional().default(false),
});

type ProfileRow = {
  role: string;
  salon_id: string;
  user_id: string;
};

type ValeRow = {
  id: string;
  public_id: number;
  status: string;
  amount: number;
  employee_id: string;
  reason: string | null;
  due_date: string | null;
};

async function getAuthenticatedProfile() {
  const supabase = await createServerClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) return { unauthorized: true as const };

  const adminClient = createServiceRoleClient();
  const { data: profile, error: profileError } = await adminClient
    .from("profiles")
    .select("role, salon_id, user_id")
    .eq("user_id", user.id)
    .maybeSingle<ProfileRow>();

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
  const parsed = ReviewValeSchema.safeParse(body ?? {});
  if (!parsed.success) {
    return NextResponse.json(
      { error: "validation_error", details: parsed.error.issues[0]?.message },
      { status: 400 }
    );
  }

  const { action, rejectionReason, createExpense, expenseCategory, payNow } = parsed.data;
  const adminClient = createServiceRoleClient();

  const { data: vale, error: findError } = await adminClient
    .from("employee_advances")
    .select("id, public_id, status, amount, employee_id, reason, due_date")
    .eq("id", idResult.data)
    .eq("salon_id", auth.profile.salon_id)
    .maybeSingle<ValeRow>();

  if (findError || !vale) {
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  }

  if (vale.status !== "pending") {
    return NextResponse.json({ error: "already_reviewed" }, { status: 409 });
  }

  const now = new Date().toISOString();

  if (action === "reject") {
    const { error: updateError } = await adminClient
      .from("employee_advances")
      .update({
        status: "rejected",
        rejection_reason: rejectionReason ?? null,
        reviewed_by_user_id: auth.profile.user_id,
      })
      .eq("id", vale.id);

    if (updateError) return NextResponse.json({ error: "internal_error" }, { status: 500 });

    return NextResponse.json({ ok: true, action: "rejected" });
  }

  const updateData: Record<string, unknown> = {
    status: "approved",
    approved_by: auth.profile.user_id,
    approved_at: now,
    reviewed_by_user_id: auth.profile.user_id,
  };

  if (payNow) {
    updateData.paid_by = auth.profile.user_id;
    updateData.paid_at = now;
  }

  const { error: updateError } = await adminClient
    .from("employee_advances")
    .update(updateData)
    .eq("id", vale.id);

  if (updateError) return NextResponse.json({ error: "internal_error" }, { status: 500 });

  let expensePublicId: number | null = null;

  if (createExpense) {
    const { data: expense, error: expenseError } = await adminClient
      .from("expenses")
      .insert({
        salon_id: auth.profile.salon_id,
        description: `Vale VLE-${String(vale.public_id).padStart(3, "0")}: ${vale.reason ?? "Sem motivo"}`,
        category: expenseCategory ?? "Serviços",
        amount: vale.amount,
        due_date: vale.due_date ?? new Date().toISOString().split("T")[0],
        created_by: auth.profile.user_id,
      })
      .select("public_id")
      .single<{ public_id: number }>();

    if (!expenseError && expense) {
      expensePublicId = expense.public_id;
    }
  }

  return NextResponse.json({
    ok: true,
    action: "approved",
    paid: payNow,
    expenseCreated: createExpense,
    expensePublicId,
  });
}
