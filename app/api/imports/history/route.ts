import { NextResponse } from "next/server";

import { requireImportAdmin } from "@/features/imports/server/auth";
import { createServiceRoleClient } from "@/lib/supabase/server";

export async function GET() {
  const auth = await requireImportAdmin();
  if (!auth.ok) return auth.response;
  const adminClient = createServiceRoleClient();

  const { data, error } = await adminClient
    .from("import_sessions")
    .select("id, file_name, file_type, entity_type, duplicate_strategy, status, summary, created_count, updated_count, ignored_count, error_count, warning_count, created_at, confirmed_at")
    .eq("salon_id", auth.profile.salonId)
    .order("created_at", { ascending: false })
    .limit(20);

  if (error) return NextResponse.json({ error: "internal_error" }, { status: 500 });
  return NextResponse.json({ imports: data ?? [] });
}
