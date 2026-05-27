"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { createServerClient, createServiceRoleClient } from "@/lib/supabase/server";

import { LoginSchema, type LoginInput } from "../schemas/login.schema";
import type { LoginError, LoginResult, UserProfile, UserRole } from "../types";

type AuthLogEvent = "LOGIN_SUCCESS" | "LOGIN_FAILURE" | "LOGIN_BLOCKED";

const roleRedirectMap: Record<UserRole, string> = {
  admin: "/dashboard",
  professional: "/agenda",
  receptionist: "/recepcao",
};

const getSafeRedirectTo = (redirectTo?: string | null): string | null => {
  if (!redirectTo) {
    return null;
  }

  if (!redirectTo.startsWith("/") || redirectTo.startsWith("//")) {
    return null;
  }

  try {
    const parsedUrl = new URL(redirectTo, "http://localhost");
    const pathnameAndSearch = `${parsedUrl.pathname}${parsedUrl.search}`;
    const disallowedTargets = new Set(["/login", "/register", "/forgot-password"]);

    if (disallowedTargets.has(parsedUrl.pathname)) {
      return null;
    }

    return pathnameAndSearch;
  } catch {
    return null;
  }
};

const getClientIp = (requestHeaders: Headers): string => {
  const forwardedFor = requestHeaders.get("x-forwarded-for");
  if (forwardedFor) {
    const firstIp = forwardedFor.split(",")[0]?.trim();
    if (firstIp) {
      return firstIp;
    }
  }

  const realIp = requestHeaders.get("x-real-ip");
  if (realIp) {
    return realIp;
  }

  return "0.0.0.0";
};

const logAuthEvent = async ({
  eventType,
  email,
  ipAddress,
  userId,
  errorCode,
}: {
  eventType: AuthLogEvent;
  email: string;
  ipAddress: string;
  userId?: string | null;
  errorCode?: LoginError;
}) => {
  try {
    const adminClient = createServiceRoleClient();
    await adminClient.from("auth_logs").insert({
      user_id: userId ?? null,
      email,
      event_type: eventType,
      ip_address: ipAddress,
      error_code: errorCode ?? null,
    });
  } catch (error) {
    console.error("Failed to insert auth log", error);
  }
};

const getSafeEmail = (input: LoginInput | Record<string, unknown>): string => {
  if (typeof input.email !== "string") {
    return "";
  }

  return input.email.trim().toLowerCase();
};

export async function signIn(input: LoginInput, redirectTo?: string): Promise<LoginResult> {
  const requestHeaders = await headers();
  const ipAddress = getClientIp(requestHeaders);
  const emailForLogs = getSafeEmail(input);

  const parsed = LoginSchema.safeParse(input);
  if (!parsed.success) {
    await logAuthEvent({
      eventType: "LOGIN_FAILURE",
      email: emailForLogs,
      ipAddress,
      errorCode: "INVALID_CREDENTIALS",
    });

    return { success: false, error: "INVALID_CREDENTIALS" };
  }

  const { email, password } = parsed.data;

  const supabase = await createServerClient();
  const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (authError || !authData.user) {
    await logAuthEvent({
      eventType: "LOGIN_FAILURE",
      email,
      ipAddress,
      errorCode: "UNAUTHORIZED",
    });

    return { success: false, error: "UNAUTHORIZED" };
  }

  const userId = authData.user.id;
  let profile: UserProfile | null = null;

  try {
    const adminClient = createServiceRoleClient();
    const { data: profileData, error: profileError } = await adminClient
      .from("profiles")
      .select("user_id, salon_id, name, role, is_active, is_platform_admin")
      .eq("user_id", userId)
      .maybeSingle<UserProfile>();

    if (profileError) {
      throw profileError;
    }

    profile = profileData;
  } catch (error) {
    console.error("Failed to load profile during sign-in", error);
    await supabase.auth.signOut();
    await logAuthEvent({
      eventType: "LOGIN_FAILURE",
      userId,
      email,
      ipAddress,
      errorCode: "SERVER_ERROR",
    });

    return { success: false, error: "SERVER_ERROR" };
  }

  if (!profile) {
    await supabase.auth.signOut();
    await logAuthEvent({
      eventType: "LOGIN_BLOCKED",
      userId,
      email,
      ipAddress,
      errorCode: "USER_NOT_FOUND",
    });

    return { success: false, error: "USER_NOT_FOUND" };
  }

  if (!profile.is_active) {
    await supabase.auth.signOut();
    await logAuthEvent({
      eventType: "LOGIN_BLOCKED",
      userId,
      email,
      ipAddress,
      errorCode: "USER_INACTIVE",
    });

    return { success: false, error: "USER_INACTIVE" };
  }

  await logAuthEvent({
    eventType: "LOGIN_SUCCESS",
    userId,
    email,
    ipAddress,
  });

  if (profile.is_platform_admin) {
    redirect("/admin");
  }

  const safeRedirectTo = getSafeRedirectTo(redirectTo);
  if (safeRedirectTo) {
    redirect(safeRedirectTo);
  }

  redirect(roleRedirectMap[profile.role] ?? "/dashboard");
}
