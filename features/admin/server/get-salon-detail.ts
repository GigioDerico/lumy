import { createServerClient } from "@/lib/supabase/server";
import { isPlatformAdmin } from "@/lib/admin/is-platform-admin";
import type { AdminSalonModuleRow } from "../types";

export type SalonDetail = {
  id: string;
  name: string;
  created_at: string;
  user_count: number;
  overrides: AdminSalonModuleRow[];
};

export async function getSalonDetailForAdmin(
  id: string,
): Promise<SalonDetail | null> {
  if (!(await isPlatformAdmin())) return null;

  const supabase = await createServerClient();
  const { data } = await supabase
    .from("salons")
    .select(
      "id, name, created_at, profiles(count), salon_modules(module_key, enabled, updated_at)",
    )
    .eq("id", id)
    .maybeSingle<{
      id: string;
      name: string;
      created_at: string;
      profiles: { count: number }[];
      salon_modules: AdminSalonModuleRow[];
    }>();

  if (!data) return null;

  return {
    id: data.id,
    name: data.name,
    created_at: data.created_at,
    user_count: data.profiles[0]?.count ?? 0,
    overrides: data.salon_modules,
  };
}
