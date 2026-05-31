"use server";

import { createServerClient, createServiceRoleClient } from "@/lib/supabase/server";
import { UpdateUserSchema } from "../schemas/create-user.schema";
import type { ActionResult, UpdateUserError, UpdateUserInput } from "../types";

export async function updateUser(
  publicId: number,
  input: UpdateUserInput
): Promise<ActionResult<UpdateUserError>> {
  const parsed = UpdateUserSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: "SERVER_ERROR" };
  }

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
    .select("user_id, role, is_active, name, phone")
    .eq("salon_id", salonId)
    .eq("public_id", publicId)
    .is("deleted_at", null)
    .maybeSingle<{
      user_id: string;
      role: string;
      is_active: boolean;
      name: string;
      phone: string | null;
    }>();

  if (!targetProfile) {
    return { success: false, error: "USER_NOT_FOUND" };
  }

  // Protect last admin: check before demoting role or deactivating an admin
  const willDemoteOrDeactivate =
    (parsed.data.role && parsed.data.role !== "admin" && targetProfile.role === "admin") ||
    (parsed.data.is_active === false && targetProfile.role === "admin");

  if (willDemoteOrDeactivate) {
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

  const updatePayload: Record<string, unknown> = {};
  if (parsed.data.name !== undefined) updatePayload.name = parsed.data.name;
  if (parsed.data.phone !== undefined) updatePayload.phone = parsed.data.phone || null;
  if (parsed.data.role !== undefined) updatePayload.role = parsed.data.role;
  if (parsed.data.is_active !== undefined) updatePayload.is_active = parsed.data.is_active;

  if (parsed.data.email !== undefined) {
    const { error: authUpdateError } = await serviceRole.auth.admin.updateUserById(
      targetProfile.user_id,
      { email: parsed.data.email }
    );

    if (authUpdateError) {
      const message = authUpdateError.message.toLowerCase();
      if (message.includes("already") || message.includes("exists")) {
        return { success: false, error: "EMAIL_ALREADY_EXISTS" };
      }

      console.error("Failed to update auth user email", authUpdateError);
      return { success: false, error: "SERVER_ERROR" };
    }
  }

  const { error: updateError } =
    Object.keys(updatePayload).length > 0
      ? await serviceRole
          .from("profiles")
          .update(updatePayload)
          .eq("salon_id", salonId)
          .eq("public_id", publicId)
      : { error: null };

  if (updateError) {
    console.error("Failed to update user profile", updateError);
    return { success: false, error: "SERVER_ERROR" };
  }

  if (
    parsed.data.name !== undefined ||
    parsed.data.email !== undefined ||
    parsed.data.phone !== undefined
  ) {
    const employeePayload: Record<string, string | null> = {};
    if (parsed.data.name !== undefined) employeePayload.name = parsed.data.name;
    if (parsed.data.email !== undefined) employeePayload.email = parsed.data.email;
    if (parsed.data.phone !== undefined) employeePayload.phone = parsed.data.phone || null;

    const { error: employeeUpdateError } = await serviceRole
      .from("employees")
      .update(employeePayload)
      .eq("salon_id", salonId)
      .eq("user_id", targetProfile.user_id)
      .is("deleted_at", null);

    if (employeeUpdateError) {
      console.error("Failed to sync employee user data", employeeUpdateError);
      return { success: false, error: "SERVER_ERROR" };
    }
  }

  // Immediately invalidate sessions when deactivating
  if (parsed.data.is_active === false) {
    const { error: banError } = await serviceRole.auth.admin.updateUserById(
      targetProfile.user_id,
      { ban_duration: "876600h" }
    );
    if (banError) {
      console.error("Failed to ban user sessions", banError);
    }
  }

  // Lift ban when reactivating
  if (parsed.data.is_active === true) {
    const { error: unbanError } = await serviceRole.auth.admin.updateUserById(
      targetProfile.user_id,
      { ban_duration: "none" }
    );
    if (unbanError) {
      console.error("Failed to unban user", unbanError);
    }
  }

  return { success: true };
}
