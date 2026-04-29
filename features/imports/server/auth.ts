import { NextResponse } from "next/server";

import { createServerClient, createServiceRoleClient } from "@/lib/supabase/server";

export type ImportAuthProfile = {
  userId: string;
  salonId: string;
  role: string;
};

export type ImportAuthResult =
  | { ok: true; profile: ImportAuthProfile }
  | { ok: false; response: NextResponse };

export async function requireImportAdmin(): Promise<ImportAuthResult> {
  const supabase = await createServerClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    return { ok: false, response: NextResponse.json({ error: "unauthorized" }, { status: 401 }) };
  }

  const adminClient = createServiceRoleClient();
  const { data: profile, error: profileError } = await adminClient
    .from("profiles")
    .select("role, salon_id, is_active")
    .eq("user_id", user.id)
    .maybeSingle<{ role: string; salon_id: string; is_active: boolean }>();

  if (profileError || !profile || !profile.is_active) {
    return { ok: false, response: NextResponse.json({ error: "unauthorized" }, { status: 401 }) };
  }

  if (profile.role !== "admin") {
    return { ok: false, response: NextResponse.json({ error: "forbidden" }, { status: 403 }) };
  }

  return { ok: true, profile: { userId: user.id, salonId: profile.salon_id, role: profile.role } };
}
