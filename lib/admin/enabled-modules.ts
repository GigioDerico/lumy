import { cache } from "react";

import { notFound } from "next/navigation";

import { createServerClient } from "@/lib/supabase/server";

export class ModuleDisabledError extends Error {
  readonly moduleKey: string;
  constructor(moduleKey: string) {
    super(`Module disabled: ${moduleKey}`);
    this.moduleKey = moduleKey;
  }
}

type ModuleRow = { key: string; is_core: boolean };
type SalonModuleRow = { module_key: string; enabled: boolean };

// cache() keyed by salonId dedupes the modules + salon_modules queries within
// a single request (layout + assertModuleEnabled both call this).
export const getEnabledModules = cache(async function getEnabledModules(
  salonId: string,
): Promise<Set<string>> {
  const supabase = await createServerClient();

  const [{ data: modules }, { data: overrides }] = await Promise.all([
    supabase.from("modules").select("key, is_core").returns<ModuleRow[]>(),
    supabase
      .from("salon_modules")
      .select("module_key, enabled")
      .eq("salon_id", salonId)
      .returns<SalonModuleRow[]>(),
  ]);

  const overrideMap = new Map((overrides ?? []).map((r) => [r.module_key, r.enabled]));
  const enabled = new Set<string>();

  for (const mod of modules ?? []) {
    if (mod.is_core) {
      enabled.add(mod.key);
      continue;
    }
    const override = overrideMap.get(mod.key);
    if (override === undefined || override === true) {
      enabled.add(mod.key);
    }
  }

  return enabled;
});

export async function assertModuleEnabled(
  salonId: string,
  moduleKey: string,
): Promise<void> {
  const enabled = await getEnabledModules(salonId);
  if (!enabled.has(moduleKey)) {
    notFound();
  }
}
