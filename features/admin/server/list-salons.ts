import { createServerClient, createServiceRoleClient } from "@/lib/supabase/server";
import { isPlatformAdmin } from "@/lib/admin/is-platform-admin";
import type { AdminSalonRow } from "../types";

type SalonAggregate = {
  id: string;
  name: string;
  created_at: string;
  plan_id: string | null;
  status: string;
  plans: { name: string } | null;
  profiles: { count: number }[];
  salon_modules: { enabled: boolean; module_key: string }[];
};

export async function listSalonsForAdmin(): Promise<AdminSalonRow[]> {
  if (!(await isPlatformAdmin())) {
    return [];
  }

  const supabase = createServiceRoleClient();

  const [{ data: salons }, { data: modules }] = await Promise.all([
    supabase
      .from("salons")
      .select("id, name, created_at, plan_id, status, plans(name), profiles(count), salon_modules(enabled, module_key)")
      .order("name", { ascending: true })
      .returns<SalonAggregate[]>(),
    supabase
      .from("modules")
      .select("key, is_core")
      .returns<{ key: string; is_core: boolean }[]>(),
  ]);

  const allModules = modules ?? [];
  const totalModules = allModules.length;
  const coreKeys = new Set(allModules.filter((m) => m.is_core).map((m) => m.key));

  return (salons ?? []).map<AdminSalonRow>((s) => {
    const overrides = new Map(s.salon_modules.map((r) => [r.module_key, r.enabled]));
    let enabledCount = 0;
    for (const mod of allModules) {
      if (coreKeys.has(mod.key)) {
        enabledCount += 1;
        continue;
      }
      const o = overrides.get(mod.key);
      if (o === undefined || o === true) enabledCount += 1;
    }
    return {
      id: s.id,
      name: s.name,
      created_at: s.created_at,
      user_count: s.profiles[0]?.count ?? 0,
      modules_enabled: enabledCount,
      modules_total: totalModules,
      plan_name: s.plans?.name ?? null,
      status: (s.status === "pending" ? "pending" : "active") as "pending" | "active",
    };
  });
}
