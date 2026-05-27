import { createServerClient } from "@/lib/supabase/server";
import { isPlatformAdmin } from "@/lib/admin/is-platform-admin";
import type { AdminPlanRow } from "../types";

type PlanRow = {
  id: string;
  name: string;
  sort_order: number;
  plan_modules: { module_key: string }[];
  salons: { count: number }[];
};

export async function listPlansForAdmin(): Promise<AdminPlanRow[]> {
  if (!(await isPlatformAdmin())) return [];

  const supabase = await createServerClient();
  const { data } = await supabase
    .from("plans")
    .select("id, name, sort_order, plan_modules(module_key), salons(count)")
    .order("sort_order", { ascending: true })
    .returns<PlanRow[]>();

  return (data ?? []).map<AdminPlanRow>((p) => ({
    id: p.id,
    name: p.name,
    sort_order: p.sort_order,
    module_keys: p.plan_modules.map((m) => m.module_key),
    salon_count: p.salons[0]?.count ?? 0,
  }));
}
