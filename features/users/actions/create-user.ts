"use server";

import { createServerClient, createServiceRoleClient } from "@/lib/supabase/server";
import { getSiteUrl } from "@/lib/site-url";
import { CreateUserSchema } from "../schemas/create-user.schema";
import type { ActionResult, CreateUserError, CreateUserInput } from "../types";

type ExistingEmployeeForUserRow = {
  id: string;
  user_id: string | null;
};

async function rollbackInvitedUser(userId: string) {
  const serviceRole = createServiceRoleClient();

  try {
    await serviceRole.auth.admin.deleteUser(userId);
  } catch (rollbackErr) {
    console.error("Failed to rollback invited user", rollbackErr);
  }
}

export async function createUser(
  input: CreateUserInput
): Promise<ActionResult<CreateUserError>> {
  const parsed = CreateUserSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: "VALIDATION_ERROR" };
  }

  const { name, email, role } = parsed.data;
  const phone = parsed.data.phone || undefined;
  const commissionRate = role === "professional" ? parsed.data.commission_rate ?? 0 : 0;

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
  let employeeToLink: ExistingEmployeeForUserRow | null = null;

  if (role === "professional") {
    const { data: existingEmployee, error: existingEmployeeError } = await serviceRole
      .from("employees")
      .select("id, user_id")
      .eq("salon_id", salonId)
      .eq("email", email)
      .is("deleted_at", null)
      .maybeSingle<ExistingEmployeeForUserRow>();

    if (existingEmployeeError) {
      console.error("Failed to check employee before invite", existingEmployeeError);
      return { success: false, error: "SERVER_ERROR" };
    }

    if (existingEmployee?.user_id) {
      return { success: false, error: "EMAIL_ALREADY_EXISTS" };
    }

    employeeToLink = existingEmployee ?? null;
  }

  const siteUrl = await getSiteUrl();
  const redirectTo = `${siteUrl}/auth/callback?next=/login`;

  // Invite via Supabase Auth Admin API — creates auth user and sends email
  const { data: inviteData, error: inviteError } =
    await serviceRole.auth.admin.inviteUserByEmail(email, {
      data: { name, role, salon_id: salonId },
      redirectTo,
    });

  if (inviteError || !inviteData?.user) {
    const msg = inviteError?.message?.toLowerCase() ?? "";
    if (
      msg.includes("already registered") ||
      msg.includes("already exists") ||
      inviteError?.code === "email_exists" ||
      inviteError?.code === "user_already_exists"
    ) {
      return { success: false, error: "EMAIL_ALREADY_EXISTS" };
    }
    console.error("Invite failed", inviteError);
    return { success: false, error: "INVITE_FAILED" };
  }

  // Check if this auth user already has a profile in our salon
  const { data: existingProfile } = await serviceRole
    .from("profiles")
    .select("user_id")
    .eq("salon_id", salonId)
    .eq("user_id", inviteData.user.id)
    .maybeSingle();

  if (existingProfile) {
    return { success: false, error: "EMAIL_ALREADY_EXISTS" };
  }

  const { error: profileError } = await serviceRole.from("profiles").insert({
    user_id: inviteData.user.id,
    salon_id: salonId,
    name,
    phone: phone ?? null,
    role,
    is_active: true,
  });

  if (profileError) {
    await rollbackInvitedUser(inviteData.user.id);
    console.error("Failed to create profile after invite", profileError);
    return { success: false, error: "SERVER_ERROR" };
  }

  if (role === "professional") {
    const employeeMutation = employeeToLink
      ? serviceRole
          .from("employees")
          .update({
            user_id: inviteData.user.id,
            name,
            phone: phone ?? null,
            commission_rate: commissionRate,
          })
          .eq("id", employeeToLink.id)
      : serviceRole.from("employees").insert({
          user_id: inviteData.user.id,
          salon_id: salonId,
          name,
          email,
          phone: phone ?? null,
          commission_rate: commissionRate,
        });

    const { error: employeeError } = await employeeMutation;

    if (employeeError) {
      await rollbackInvitedUser(inviteData.user.id);
      console.error("Failed to sync employee after invite", employeeError);
      return { success: false, error: "SERVER_ERROR" };
    }
  }

  return { success: true };
}
