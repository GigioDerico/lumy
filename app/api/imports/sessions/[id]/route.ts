import { NextResponse } from "next/server";

import { requireImportAdmin } from "@/features/imports/server/auth";
import { createServiceRoleClient } from "@/lib/supabase/server";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requireImportAdmin();
  if (!auth.ok) return auth.response;
  const { id } = await context.params;
  const adminClient = createServiceRoleClient();

  const { data: session, error } = await adminClient
    .from("import_sessions")
    .select("id, file_name, file_type, entity_type, duplicate_strategy, status, summary, created_count, updated_count, ignored_count, error_count, warning_count, created_at, confirmed_at")
    .eq("id", id)
    .eq("salon_id", auth.profile.salonId)
    .maybeSingle();

  if (error) return NextResponse.json({ error: "internal_error" }, { status: 500 });
  if (!session) return NextResponse.json({ error: "not_found" }, { status: 404 });

  const { data: rows, error: rowsError } = await adminClient
    .from("import_session_rows")
    .select("id, entity_type, sheet_name, row_number, status, payload, normalized_payload, messages")
    .eq("session_id", id)
    .order("entity_type", { ascending: true })
    .order("row_number", { ascending: true });

  if (rowsError) return NextResponse.json({ error: "internal_error" }, { status: 500 });
  return NextResponse.json({ ...session, rows: rows ?? [] });
}
