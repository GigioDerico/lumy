import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { createServerClient, createServiceRoleClient } from "@/lib/supabase/server";

const ALLOWED_ROLES = ["admin", "receptionist"] as const;

const MarcarPagoSchema = z.object({
  action: z.literal("marcar_pago"),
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

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await getAuthenticatedProfile();
  if (auth.unauthorized) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (auth.forbidden) return NextResponse.json({ error: "forbidden" }, { status: 403 });

  const { id } = await params;
  const idParsed = z.string().uuid().safeParse(id);
  if (!idParsed.success) {
    return NextResponse.json({ error: "invalid_id" }, { status: 400 });
  }
  const body = (await request.json().catch(() => null)) as unknown;
  const parsed = MarcarPagoSchema.safeParse(body ?? {});
  if (!parsed.success) {
    return NextResponse.json({ error: "validation_error" }, { status: 400 });
  }

  const adminClient = createServiceRoleClient();

  const { data: expense, error: findError } = await adminClient
    .from("expenses")
    .select("id, paid_at")
    .eq("id", id)
    .eq("salon_id", auth.profile.salon_id)
    .is("deleted_at", null)
    .maybeSingle<{ id: string; paid_at: string | null }>();

  if (findError || !expense) {
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  }

  if (expense.paid_at) {
    return NextResponse.json({ error: "already_paid" }, { status: 409 });
  }

  const { error: updateError } = await adminClient
    .from("expenses")
    .update({ paid_at: new Date().toISOString() })
    .eq("id", id)
    .eq("salon_id", auth.profile.salon_id);

  if (updateError) return NextResponse.json({ error: "internal_error" }, { status: 500 });

  return NextResponse.json({ ok: true });
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await getAuthenticatedProfile();
  if (auth.unauthorized) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (auth.forbidden) return NextResponse.json({ error: "forbidden" }, { status: 403 });

  const { id } = await params;
  const idParsed = z.string().uuid().safeParse(id);
  if (!idParsed.success) {
    return NextResponse.json({ error: "invalid_id" }, { status: 400 });
  }
  const adminClient = createServiceRoleClient();

  const { error } = await adminClient
    .from("expenses")
    .update({ deleted_at: new Date().toISOString() })
    .eq("id", id)
    .eq("salon_id", auth.profile.salon_id);

  if (error) return NextResponse.json({ error: "internal_error" }, { status: 500 });

  return NextResponse.json({ ok: true });
}
