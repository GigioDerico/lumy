"use server";

import { revalidatePath } from "next/cache";
import { createServiceRoleClient } from "@/lib/supabase/server";
import { isPlatformAdmin } from "@/lib/admin/is-platform-admin";
import {
  UpdateSalonIdentitySchema,
  type UpdateSalonIdentityInput,
} from "../schemas/update-salon-identity.schema";
import type { AdminActionResult } from "../types";

export type UpdateSalonIdentityError = "VALIDATION_ERROR" | "UNAUTHORIZED" | "DB_ERROR";

export async function updateSalonIdentity(
  input: UpdateSalonIdentityInput,
): Promise<AdminActionResult<UpdateSalonIdentityError>> {
  if (!(await isPlatformAdmin())) return { success: false, error: "UNAUTHORIZED" };

  const parsed = UpdateSalonIdentitySchema.safeParse(input);
  if (!parsed.success) return { success: false, error: "VALIDATION_ERROR" };

  const { salonId, business_type, visual_theme } = parsed.data;
  const supabase = createServiceRoleClient();
  try {
    const { error } = await supabase
      .from("salons")
      .update({ business_type, visual_theme })
      .eq("id", salonId)
      .select("id")
      .single();

    if (error) return { success: false, error: "DB_ERROR" };
  } catch {
    return { success: false, error: "DB_ERROR" };
  }

  revalidatePath("/admin/empresas");
  revalidatePath(`/admin/empresas/${salonId}`);
  revalidatePath("/(dashboard)", "layout");
  revalidatePath("/mobile/(app)", "layout");
  revalidatePath(`/agendar/${salonId}`);
  revalidatePath(`/api/public/salon/${salonId}`);
  return { success: true };
}
