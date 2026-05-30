"use server";

import type { AuthError } from "@supabase/supabase-js";
import { redirect } from "next/navigation";

import { createServerClient, createServiceRoleClient } from "@/lib/supabase/server";

import { RegisterSchema, type RegisterInput } from "../schemas/register.schema";
import type { RegisterResult } from "../types";

const hasPasswordIssue = (issues: { path: PropertyKey[] }[]) =>
  issues.some((issue) => issue.path[0] === "password");

const isEmailAlreadyExistsError = (error: AuthError) =>
  error.code === "user_already_exists" ||
  error.code === "email_exists" ||
  error.message.toLowerCase().includes("already registered") ||
  error.message.toLowerCase().includes("already exists");

const isPasswordStrengthError = (error: AuthError) =>
  error.code === "weak_password" || error.message.toLowerCase().includes("password");

export async function register(input: RegisterInput): Promise<RegisterResult> {
  const parsed = RegisterSchema.safeParse(input);

  if (!parsed.success) {
    if (hasPasswordIssue(parsed.error.issues)) {
      return { success: false, error: "INVALID_PASSWORD_STRENGTH" };
    }

    return { success: false, error: "VALIDATION_ERROR" };
  }

  const { name, email, password, salon_name: salonName } = parsed.data;
  const supabase = await createServerClient();

  const { data: signUpData, error: signUpError } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: { name },
    },
  });

  if (signUpError) {
    if (isEmailAlreadyExistsError(signUpError)) {
      return { success: false, error: "EMAIL_ALREADY_EXISTS" };
    }

    if (isPasswordStrengthError(signUpError)) {
      return { success: false, error: "INVALID_PASSWORD_STRENGTH" };
    }

    return { success: false, error: "SERVER_ERROR" };
  }

  const createdUser = signUpData.user;
  if (!createdUser) {
    return { success: false, error: "SERVER_ERROR" };
  }

  if (Array.isArray(createdUser.identities) && createdUser.identities.length === 0) {
    return { success: false, error: "EMAIL_ALREADY_EXISTS" };
  }

  const serviceRoleClient = createServiceRoleClient();
  const { error: rpcError } = await serviceRoleClient.rpc("register_salon_admin", {
    p_user_id: createdUser.id,
    p_name: name,
    p_salon_name: salonName,
  });

  if (rpcError) {
    try {
      await serviceRoleClient.auth.admin.deleteUser(createdUser.id);
    } catch (rollbackError) {
      console.error("Failed to rollback user after register RPC error", rollbackError);
    }

    await supabase.auth.signOut();
    return { success: false, error: "SERVER_ERROR" };
  }

  redirect("/aguardando-aprovacao");
}
