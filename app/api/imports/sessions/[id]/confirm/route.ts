import { NextResponse } from "next/server";

import { requireImportAdmin } from "@/features/imports/server/auth";
import { confirmImportSession } from "@/features/imports/server/confirm-session";
import { createServiceRoleClient } from "@/lib/supabase/server";

export async function POST(_request: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requireImportAdmin();
  if (!auth.ok) return auth.response;
  const { id } = await context.params;

  const result = await confirmImportSession({
    adminClient: createServiceRoleClient(),
    sessionId: id,
    salonId: auth.profile.salonId,
  });

  if ("error" in result) {
    const status = result.error === "not_found" ? 404 : 409;
    return NextResponse.json({ error: result.error }, { status });
  }

  return NextResponse.json(result);
}
