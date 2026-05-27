"use server";

import { revalidatePath } from "next/cache";
import { createServiceRoleClient } from "@/lib/supabase/server";
import { isPlatformAdmin } from "@/lib/admin/is-platform-admin";
import { UpdateSalonPlanSchema, type UpdateSalonPlanInput } from "../schemas/update-salon-plan.schema";
import type { AdminActionResult } from "../types";

export type UpdateSalonPlanError = "VALIDATION_ERROR" | "UNAUTHORIZED" | "DB_ERROR";

export async function updateSalonPlan(
  input: UpdateSalonPlanInput,
): Promise<AdminActionResult<UpdateSalonPlanError>> {
  if (!(await isPlatformAdmin())) return { success: false, error: "UNAUTHORIZED" };

  const parsed = UpdateSalonPlanSchema.safeParse(input);
  if (!parsed.success) return { success: false, error: "VALIDATION_ERROR" };

  const supabase = createServiceRoleClient();
  const { error } = await supabase
    .from("salons")
    .update({ plan_id: parsed.data.plan_id })
    .eq("id", parsed.data.salonId);

  if (error) return { success: false, error: "DB_ERROR" };

  revalidatePath(`/admin/empresas/${parsed.data.salonId}`);
  revalidatePath("/admin/empresas");
  return { success: true };
}
