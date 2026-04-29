import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { createServerClient, createServiceRoleClient } from "@/lib/supabase/server";

const ALLOWED_ROLES = ["admin", "receptionist"] as const;

const ParamsSchema = z.object({
  id: z.string().uuid("id da comanda inválido"),
});

const BodySchema = z.object({
  status: z.enum(["em_aberto", "em_atendimento", "aguardando_pagamento", "finalizada", "cancelada"]),
});

type ProfileRow = { role: string; salon_id: string };

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const parsedParams = ParamsSchema.safeParse(await params);
  if (!parsedParams.success) {
    return NextResponse.json(
      { error: "validation_error", details: "id da comanda inválido" },
      { status: 400 }
    );
  }
  const commandId = parsedParams.data.id;

  const supabase = await createServerClient();
  const {
    data: { user },
    error: sessionError,
  } = await supabase.auth.getUser();

  if (sessionError || !user) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const rawBody = (await request.json().catch(() => null)) as unknown;
  const parsedBody = BodySchema.safeParse(rawBody ?? {});
  if (!parsedBody.success) {
    return NextResponse.json(
      { error: "validation_error", details: parsedBody.error.issues[0]?.message },
      { status: 400 }
    );
  }

  const adminClient = createServiceRoleClient();

  const { data: profile } = await adminClient
    .from("profiles")
    .select("role, salon_id")
    .eq("user_id", user.id)
    .maybeSingle<ProfileRow>();

  if (!profile) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  if (!(ALLOWED_ROLES as readonly string[]).includes(profile.role)) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  try {
    // Verify command exists and belongs to salon
    const { data: command } = await adminClient
      .from("cashier_tickets")
      .select("id, status")
      .eq("id", commandId)
      .eq("salon_id", profile.salon_id)
      .is("deleted_at", null)
      .maybeSingle<{ id: string; status: string }>();

    if (!command) {
      return NextResponse.json({ error: "command_not_found" }, { status: 404 });
    }

    // Update status
    const { data: updated, error: updateError } = await adminClient
      .from("cashier_tickets")
      .update({ status: parsedBody.data.status })
      .eq("id", commandId)
      .eq("salon_id", profile.salon_id)
      .is("deleted_at", null)
      .select("id, public_id, status, open_time, customer_id, total_amount")
      .maybeSingle();

    if (updateError) throw updateError;
    if (!updated) {
      return NextResponse.json({ error: "command_not_found" }, { status: 404 });
    }

    return NextResponse.json(updated);
  } catch {
    return NextResponse.json({ error: "internal_error" }, { status: 500 });
  }
}
