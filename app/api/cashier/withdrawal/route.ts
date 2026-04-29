// app/api/cashier/withdrawal/route.ts
import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { createServerClient, createServiceRoleClient } from "@/lib/supabase/server";

const ALLOWED_ROLES = ["admin", "receptionist"] as const;

const WithdrawalSchema = z.object({
  amount: z.number().int().positive(),
  reason: z.string().min(1).max(500),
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

export async function POST(request: NextRequest) {
  const auth = await getAuthenticatedProfile();
  if (auth.unauthorized) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (auth.forbidden) return NextResponse.json({ error: "forbidden" }, { status: 403 });

  const body = (await request.json().catch(() => null)) as unknown;
  const parsed = WithdrawalSchema.safeParse(body ?? {});
  if (!parsed.success) {
    return NextResponse.json({ error: "validation_error" }, { status: 400 });
  }

  const adminClient = createServiceRoleClient();

  // Buscar email do usuário
  const { data: userData } = await adminClient.auth.admin.getUserById(auth.profile.user_id);
  const email = userData?.user?.email ?? "";

  const { data, error } = await adminClient
    .from("cash_withdrawals")
    .insert({
      salon_id: auth.profile.salon_id,
      business_date: new Date().toISOString().split("T")[0],
      amount: parsed.data.amount,
      reason: parsed.data.reason,
      created_by: auth.profile.user_id,
      created_by_email: email,
    })
    .select("id, amount, reason, created_at")
    .single();

  if (error) {
    return NextResponse.json({ error: "internal_error" }, { status: 500 });
  }

  return NextResponse.json(data, { status: 201 });
}
