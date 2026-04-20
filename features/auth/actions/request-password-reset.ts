"use server";

import { headers } from "next/headers";

import { createServerClient } from "@/lib/supabase/server";

import { ForgotPasswordSchema, type ForgotPasswordInput } from "../schemas/reset-password.schema";
import type { PasswordResetRequestResult } from "../types";

const getSiteUrl = async () => {
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? process.env.SITE_URL;
  if (siteUrl) {
    return siteUrl.replace(/\/$/, "");
  }

  const requestHeaders = await headers();
  const origin = requestHeaders.get("origin");
  if (origin) {
    return origin.replace(/\/$/, "");
  }

  const host = requestHeaders.get("x-forwarded-host") ?? requestHeaders.get("host");
  if (!host) {
    throw new Error("Unable to resolve site URL for password reset.");
  }

  const protocol = requestHeaders.get("x-forwarded-proto") ?? "http";
  return `${protocol}://${host}`;
};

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
