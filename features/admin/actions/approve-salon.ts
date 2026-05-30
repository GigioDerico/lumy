"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { createServiceRoleClient } from "@/lib/supabase/server";
import { isPlatformAdmin } from "@/lib/admin/is-platform-admin";
import { sendApprovalEmail } from "../lib/send-approval-email";
import type { AdminActionResult } from "../types";

const ApproveSchema = z.object({
  salonId: z.string().uuid(),
  planId: z.string().uuid(),
});

export type ApproveSalonError = "UNAUTHORIZED" | "VALIDATION_ERROR" | "DB_ERROR" | "NOT_FOUND";

export async function approveSalon(
  input: unknown,
): Promise<AdminActionResult<ApproveSalonError>> {
  if (!(await isPlatformAdmin())) {
    return { success: false, error: "UNAUTHORIZED" };
  }

  const parsed = ApproveSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: "VALIDATION_ERROR" };
  }

  const { salonId, planId } = parsed.data;
  const admin = createServiceRoleClient();

  const { data: updated, error: updateError } = await admin
    .from("salons")
    .update({ status: "active", plan_id: planId })
    .eq("id", salonId)
    .eq("status", "pending")
    .select("id");

  if (updateError) {
    console.error("[approveSalon] DB error:", updateError);
    return { success: false, error: "DB_ERROR" };
  }

  if (!updated || updated.length === 0) {
    return { success: false, error: "NOT_FOUND" };
  }

  try {
    const [{ data: salon }, { data: profile }] = await Promise.all([
      admin
        .from("salons")
        .select("name")
        .eq("id", salonId)
        .maybeSingle<{ name: string }>(),
      admin
        .from("profiles")
        .select("name, user_id")
        .eq("salon_id", salonId)
        .eq("role", "admin")
        .maybeSingle<{ name: string; user_id: string }>(),
    ]);

    if (profile?.user_id) {
      const { data: authUser } = await admin.auth.admin.getUserById(profile.user_id);
      const email = authUser?.user?.email;
      if (email) {
        await sendApprovalEmail({
          to: email,
          userName: profile.name,
          salonName: salon?.name ?? "",
        });
      }
    }
  } catch (emailErr) {
    console.error("[approveSalon] Email dispatch failed (non-blocking):", emailErr);
  }

  revalidatePath("/admin/empresas");
  return { success: true };
}
