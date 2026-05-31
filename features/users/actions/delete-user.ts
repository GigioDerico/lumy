"use server";

import { createServerClient, createServiceRoleClient } from "@/lib/supabase/server";
import type { ActionResult, DeleteUserError } from "../types";

export async function deleteUser(
  publicId: number
): Promise<ActionResult<DeleteUserError>> {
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

  const salonId = viewerProfile.salon_id;
  const serviceRole = createServiceRoleClient();

  const { data: targetProfile } = await serviceRole
    .from("profiles")
    .select("user_id, role, is_active, deleted_at")
    .eq("salon_id", salonId)
    .eq("public_id", publicId)
    .is("deleted_at", null)
    .maybeSingle<{
      user_id: string;
      role: string;
      is_active: boolean;
      deleted_at: string | null;
    }>();

  if (!targetProfile) {
    return { success: false, error: "USER_NOT_FOUND" };
  }

  // Protect last active admin
  if (targetProfile.role === "admin" && targetProfile.is_active) {
    const { count } = await serviceRole
      .from("profiles")
      .select("user_id", { count: "exact", head: true })
      .eq("salon_id", salonId)
      .eq("role", "admin")
      .eq("is_active", true)
      .is("deleted_at", null)
      .neq("user_id", targetProfile.user_id);

    if ((count ?? 0) === 0) {
      return { success: false, error: "LAST_ADMIN_PROTECTED" };
    }
  }

  const now = new Date();

  // Soft delete profile first
  const { error: profileError } = await serviceRole
    .from("profiles")
    .update({ deleted_at: now.toISOString() })
    .eq("salon_id", salonId)
    .eq("public_id", publicId)
    .is("deleted_at", null);

  if (profileError) {
    console.error("Failed to soft delete profile", profileError);
    return { success: false, error: "SERVER_ERROR" };
  }

  // Rename auth email (best-effort — profile already deleted)
  try {
    const timestamp = now.getTime();
    const { data: authUser } = await serviceRole.auth.admin.getUserById(
      targetProfile.user_id
    );
    const currentEmail = authUser?.user?.email;

    if (currentEmail) {
      const deletedEmail = `_deleted_${timestamp}_${currentEmail}`;
      const { error: emailError } = await serviceRole.auth.admin.updateUserById(
        targetProfile.user_id,
        { email: deletedEmail }
      );
      if (emailError) {
        console.warn("Failed to update auth user email for delete", emailError);
      }
    }
  } catch (err) {
    console.warn("Failed to rename auth email during delete", err);
  }

  // Soft delete linked employee (best-effort)
  const { error: employeeError } = await serviceRole
    .from("employees")
    .update({ deleted_at: now.toISOString() })
    .eq("salon_id", salonId)
    .eq("user_id", targetProfile.user_id)
    .is("deleted_at", null);

  if (employeeError) {
    console.warn("Failed to soft delete linked employee", employeeError);
  }

  return { success: true };
}
