// Lightweight endpoint: returns {id: uuid, name} list for vendas filter dropdown
import { NextResponse } from "next/server";
import { createServerClient, createServiceRoleClient } from "@/lib/supabase/server";

const ALLOWED_ROLES = ["admin", "receptionist"] as const;

export async function GET() {
  const supabase = await createServerClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const adminClient = createServiceRoleClient();
  const { data: profile } = await adminClient
    .from("profiles")
    .select("role, salon_id")
    .eq("user_id", user.id)
    .maybeSingle<{ role: string; salon_id: string }>();

  if (!profile || !(ALLOWED_ROLES as readonly string[]).includes(profile.role)) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  const { data: employees } = await adminClient
    .from("employees")
    .select("id, name")
    .eq("salon_id", profile.salon_id)
    .is("deleted_at", null)
    .order("name")
    .returns<{ id: string; name: string }[]>();

  return NextResponse.json({ employees: employees ?? [] });
}
