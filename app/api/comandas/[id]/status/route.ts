import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { createServerClient, createServiceRoleClient } from "@/lib/supabase/server";

const ALLOWED_ROLES = ["admin", "receptionist", "professional"] as const;

const UpdateStatusSchema = z.object({
  status: z.enum(["em_aberto", "em_atendimento", "finalizada"]),
});

const VALID_TRANSITIONS: Record<string, string[]> = {
  em_aberto: ["em_atendimento"],
  em_atendimento: ["em_aberto", "finalizada"],
  finalizada: ["em_aberto"],
};

async function getAuthenticatedProfile() {
  const supabase = await createServerClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();
  if (error || !user) return { profile: null, unauthorized: true as const };

  const adminClient = createServiceRoleClient();
  const { data: profile } = await adminClient
    .from("profiles")
    .select("role, salon_id")
    .eq("user_id", user.id)
    .maybeSingle<{ role: string; salon_id: string }>();

  if (!profile || !(ALLOWED_ROLES as readonly string[]).includes(profile.role)) {
    return { profile: null, unauthorized: !profile as true };
  }
  return { profile, unauthorized: false as const };
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const auth = await getAuthenticatedProfile();
  if (auth.unauthorized || !auth.profile) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const body = (await request.json().catch(() => null)) as unknown;
  const parsed = UpdateStatusSchema.safeParse(body ?? {});
  if (!parsed.success) {
    return NextResponse.json(
      { error: "validation_error", details: parsed.error.issues[0]?.message },
      { status: 400 }
    );
  }

  const newStatus = parsed.data.status;
  const adminClient = createServiceRoleClient();

  try {
    const { data: ticket } = await adminClient
      .from("cashier_tickets")
      .select("id, status")
      .eq("id", id)
      .eq("salon_id", auth.profile.salon_id)
      .is("deleted_at", null)
      .maybeSingle<{ id: string; status: string }>();

    if (!ticket) {
      return NextResponse.json({ error: "not_found" }, { status: 404 });
    }

    if (
      (newStatus === "finalizada" || ticket.status === "finalizada") &&
      auth.profile.role === "professional"
    ) {
      return NextResponse.json({ error: "forbidden" }, { status: 403 });
    }

    const allowed = VALID_TRANSITIONS[ticket.status] ?? [];
    if (!allowed.includes(newStatus)) {
      return NextResponse.json(
        { error: "invalid_transition", from: ticket.status, to: newStatus },
        { status: 422 }
      );
    }

    if (newStatus === "finalizada") {
      const { data: openSession } = await adminClient
        .from("cashier_day_sessions")
        .select("id")
        .eq("salon_id", auth.profile.salon_id)
        .is("closed_at", null)
        .maybeSingle();

      if (!openSession) {
        return NextResponse.json({ error: "caixa_closed" }, { status: 409 });
      }
    }

    const updateData: Record<string, unknown> = { status: newStatus };
    if (newStatus === "finalizada") {
      updateData.close_time = new Date().toISOString();
      updateData.is_paid = true;
    } else if (newStatus === "em_aberto" && ticket.status === "finalizada") {
      updateData.close_time = null;
      updateData.is_paid = false;
    }

    const { data: updated, error: updateError } = await adminClient
      .from("cashier_tickets")
      .update(updateData)
      .eq("id", id)
      .select("id, status")
      .single<{ id: string; status: string }>();

    if (updateError) throw updateError;

    return NextResponse.json({
      id: updated.id,
      status: updated.status,
      requiresPayment: newStatus === "finalizada",
    });
  } catch {
    return NextResponse.json({ error: "internal_error" }, { status: 500 });
  }
}
