"use server";

import { createServerClient, createServiceRoleClient } from "@/lib/supabase/server";
import { getSiteUrl } from "@/lib/site-url";
import type { ActionResult, ResendInviteError } from "../types";

export async function resendInvite(
  publicId: number
): Promise<ActionResult<ResendInviteError>> {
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

  if (!authUser?.user) {
    return { success: false, error: "USER_NOT_FOUND" };
  }

  if (authUser.user.last_sign_in_at != null) {
    return { success: false, error: "INVITE_NOT_PENDING" };
  }

  const siteUrl = await getSiteUrl();
  const redirectTo = `${siteUrl}/auth/callback?next=/login`;

  const { error: inviteError } = await serviceRole.auth.admin.inviteUserByEmail(
    authUser.user.email ?? "",
    { redirectTo }
  );

  if (inviteError) {
    console.error("Failed to resend invite", inviteError);
    return { success: false, error: "SERVER_ERROR" };
  }

  return { success: true };
}
