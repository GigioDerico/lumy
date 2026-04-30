"use server";

import { createServerClient, createServiceRoleClient } from "@/lib/supabase/server";
import { getSiteUrl } from "@/lib/site-url";

import type { ActionResult, SendPasswordResetError } from "../types";

export async function sendPasswordReset(
  publicId: number
): Promise<ActionResult<SendPasswordResetError>> {
  const supabase = await createServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, error: "UNAUTHORIZED" };
  }

  const { data: viewerProfile } = await supabase
    .from("profiles")
    .select("role, salon_id, is_active")
    .eq("user_id", user.id)
    .maybeSingle<{ role: string; salon_id: string; is_active: boolean }>();

  if (!viewerProfile?.is_active || viewerProfile.role !== "admin") {
    return { success: false, error: "UNAUTHORIZED" };
  }

  const serviceRole = createServiceRoleClient();
  const { data: targetProfile } = await serviceRole
    .from("profiles")
    .select("user_id")
    .eq("salon_id", viewerProfile.salon_id)
    .eq("public_id", publicId)
    .maybeSingle<{ user_id: string }>();

  if (!targetProfile) {
    return { success: false, error: "USER_NOT_FOUND" };
  }

  const { data: authUser } = await serviceRole.auth.admin.getUserById(targetProfile.user_id);
  const email = authUser?.user?.email;

  if (!email) {
    return { success: false, error: "USER_NOT_FOUND" };
  }

  try {
    const siteUrl = await getSiteUrl();
    const redirectTo = `${siteUrl}/auth/callback?next=/reset-password`;
    const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo });

    if (error) {
      console.error("Failed to send password reset", error);
      return { success: false, error: "SERVER_ERROR" };
    }

    return { success: true };
  } catch (error) {
    console.error("Failed to send password reset", error);
    return { success: false, error: "SERVER_ERROR" };
  }
}
