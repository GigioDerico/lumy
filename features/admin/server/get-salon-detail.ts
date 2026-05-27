import { createServiceRoleClient } from "@/lib/supabase/server";
import { isPlatformAdmin } from "@/lib/admin/is-platform-admin";
import type { AdminSalonModuleRow } from "../types";

export type SalonDetail = {
  id: string;
  name: string;
  created_at: string;
  user_count: number;
  plan_id: string | null;
  overrides: AdminSalonModuleRow[];
};

export async function getSalonDetailForAdmin(
  id: string,
): Promise<SalonDetail | null> {
  if (!(await isPlatformAdmin())) return null;

  const supabase = createServiceRoleClient();
  const { data } = await supabase
    .from("salons")
    .select(
      "id, name, created_at, plan_id, profiles(count), salon_modules(module_key, enabled, updated_at)",
    )
    .eq("id", id)
    .maybeSingle<{
      id: string;
      name: string;
      created_at: string;
      plan_id: string | null;
      profiles: { count: number }[];
      salon_modules: AdminSalonModuleRow[];
    }>();

  if (!data) return null;

  return {
    id: data.id,
    name: data.name,
    created_at: data.created_at,
    user_count: data.profiles[0]?.count ?? 0,
    plan_id: data.plan_id,
    overrides: data.salon_modules,
  };
}
