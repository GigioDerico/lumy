"use server";

import { createServerClient } from "@/lib/supabase/server";
import { getSiteUrl } from "@/lib/site-url";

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
    const siteUrl = await getSiteUrl();
    const redirectTo = `${siteUrl}/auth/callback?next=/reset-password`;

    const { error } = await supabase.auth.resetPasswordForEmail(parsed.data.email, {
      redirectTo,
    });

    if (error) {
      console.error("Supabase resetPasswordForEmail returned an error", error);
      return { success: false, error: "SERVER_ERROR" };
    }

    // Security requirement: do not leak whether the email exists.
    return { success: true };
  } catch (error) {
    console.error("Failed to request password reset", error);
    return { success: false, error: "SERVER_ERROR" };
  }
}
