"use server";

import type { AuthError } from "@supabase/supabase-js";
import { redirect } from "next/navigation";

import { createServerClient } from "@/lib/supabase/server";

import { ResetPasswordSchema, type ResetPasswordInput } from "../schemas/reset-password.schema";
import type { PasswordResetConfirmResult } from "../types";

const isInvalidSessionError = (error: AuthError) => {
  const errorCode = error.code?.toLowerCase();
  const errorMessage = error.message.toLowerCase();

  return (
    error.status === 401 ||
    errorCode === "session_not_found" ||
    errorCode === "bad_jwt" ||
    errorCode === "refresh_token_not_found" ||
    errorMessage.includes("session") ||
    errorMessage.includes("invalid token")
  );
};

export async function confirmPasswordReset(
  input: ResetPasswordInput
): Promise<PasswordResetConfirmResult> {
  const parsed = ResetPasswordSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: "VALIDATION_ERROR" };
  }

  const supabase = await createServerClient();

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    return { success: false, error: "INVALID_SESSION" };
  }

  try {
    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("is_active")
      .eq("user_id", user.id)
      .maybeSingle<{ is_active: boolean }>();

    if (profileError) {
      throw profileError;
    }

    if (profile && !profile.is_active) {
      await supabase.auth.signOut();
      return { success: false, error: "USER_INACTIVE" };
    }
  } catch (error) {
    console.error("Failed to validate active account during password reset", error);
    return { success: false, error: "SERVER_ERROR" };
  }

  const { error: updateError } = await supabase.auth.updateUser({
    password: parsed.data.new_password,
  });

  if (updateError) {
    if (isInvalidSessionError(updateError)) {
      return { success: false, error: "INVALID_SESSION" };
    }

    console.error("Failed to confirm password reset", updateError);
    return { success: false, error: "SERVER_ERROR" };
  }

  await supabase.auth.signOut();
  redirect("/login?reset=success");
}
