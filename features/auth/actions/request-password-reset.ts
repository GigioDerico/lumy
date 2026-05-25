"use server";

import { createServerClient } from "@/lib/supabase/server";

import { ForgotPasswordSchema, type ForgotPasswordInput } from "../schemas/reset-password.schema";
import type { PasswordResetRequestResult } from "../types";

export async function requestPasswordReset(
  input: ForgotPasswordInput
): Promise<PasswordResetRequestResult> {
  const parsed = ForgotPasswordSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: "SERVER_ERROR" };
  }

  try {
    const supabase = await createServerClient();

    const { error } = await supabase.auth.resetPasswordForEmail(parsed.data.email);

    if (error) {
      console.error("Supabase resetPasswordForEmail returned an error", error);
      return { success: false, error: "SERVER_ERROR" };
    }

    return { success: true };
  } catch (error) {
    console.error("Failed to request password reset", error);
    return { success: false, error: "SERVER_ERROR" };
  }
}
