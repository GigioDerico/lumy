"use server";

import { revalidatePath } from "next/cache";

import { createServerClient } from "@/lib/supabase/server";
import { isPlatformAdmin } from "@/lib/admin/is-platform-admin";

import {
  ToggleSalonModuleSchema,
  type ToggleSalonModuleInput,
} from "../schemas/toggle-salon-module.schema";
import type { AdminActionResult } from "../types";

export type ToggleSalonModuleError =
  | "VALIDATION_ERROR"
  | "UNAUTHORIZED"
  | "CORE_MODULE"
  | "DB_ERROR";

export async function toggleSalonModule(
  input: ToggleSalonModuleInput,
): Promise<AdminActionResult<ToggleSalonModuleError>> {
  const parsed = ToggleSalonModuleSchema.safeParse(input);
  if (!parsed.success) return { success: false, error: "VALIDATION_ERROR" };

  if (!(await isPlatformAdmin())) {
    return { success: false, error: "UNAUTHORIZED" };
  }

  const supabase = await createServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { error } = await supabase.from("salon_modules").upsert(
    {
      salon_id: parsed.data.salonId,
      module_key: parsed.data.moduleKey,
      enabled: parsed.data.enabled,
      updated_by: user?.id ?? null,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "salon_id,module_key" },
  );

  if (error) {
    if (error.code === "P0001") return { success: false, error: "CORE_MODULE" };
    return { success: false, error: "DB_ERROR" };
  }

  revalidatePath(`/admin/empresas/${parsed.data.salonId}`);
  revalidatePath("/admin");
  return { success: true };
}
