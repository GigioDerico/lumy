"use server";

import { randomBytes } from "crypto";
import { createServerClient, createServiceRoleClient } from "@/lib/supabase/server";
import { isPlatformAdmin } from "@/lib/admin/is-platform-admin";
import { CreateSalonSchema } from "../schemas/create-salon.schema";

export type CreateSalonState =
  | { success: true; tempPassword: string; salonName: string }
  | { success: false; error: string }
  | null;

function generateTempPassword(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789!@#$";
  const bytes = randomBytes(16);
  return Array.from(bytes, (b) => chars[b % chars.length]).join("");
}

export async function createSalonWithAdmin(
  _prev: CreateSalonState,
  formData: FormData,
): Promise<CreateSalonState> {
  if (!(await isPlatformAdmin())) {
    return { success: false, error: "Sem permissão." };
  }

  const parsed = CreateSalonSchema.safeParse({
    name: formData.get("name"),
    email: formData.get("email"),
    plan_id: formData.get("plan_id") || null,
  });

  if (!parsed.success) {
    const msg = parsed.error.issues[0]?.message ?? "Dados inválidos.";
    return { success: false, error: msg };
  }

  const { name, email, plan_id } = parsed.data;
  const tempPassword = generateTempPassword();
  const serviceClient = createServiceRoleClient();

  // 1. Criar usuário no Auth
  const { data: authData, error: authError } = await serviceClient.auth.admin.createUser({
    email,
    password: tempPassword,
    email_confirm: true,
  });

  if (authError) {
    if (authError.message.includes("already been registered")) {
      return { success: false, error: "E-mail já cadastrado no sistema." };
    }
    return { success: false, error: "Erro ao criar usuário. Tente novamente." };
  }

  if (!authData.user) {
    return { success: false, error: "Erro ao criar usuário. Tente novamente." };
  }

  const userId = authData.user.id;
  const supabase = await createServerClient();

  // 2. Criar salon
  const { data: salon, error: salonError } = await supabase
    .from("salons")
    .insert({ name, plan_id })
    .select("id")
    .single<{ id: string }>();

  if (salonError || !salon) {
    await serviceClient.auth.admin.deleteUser(userId);
    return { success: false, error: "Erro ao criar empresa. Tente novamente." };
  }

  // 3. Criar profile
  const { error: profileError } = await supabase
    .from("profiles")
    .insert({ user_id: userId, salon_id: salon.id, role: "admin" });

  if (profileError) {
    await serviceClient.auth.admin.deleteUser(userId);
    // Note: Using session client for rollback. This works because the user has RLS access
    // to their own newly-created salon. In production, consider service role for guaranteed cleanup.
    await supabase.from("salons").delete().eq("id", salon.id);
    return { success: false, error: "Erro ao criar perfil. Tente novamente." };
  }

  // 4. Seed salon_modules: desabilitar módulos fora do plano
  if (plan_id) {
    const { data: planModules } = await supabase
      .from("plan_modules")
      .select("module_key")
      .eq("plan_id", plan_id)
      .returns<{ module_key: string }[]>();

    const { data: allModules } = await supabase
      .from("modules")
      .select("key, is_core")
      .returns<{ key: string; is_core: boolean }[]>();

    const planKeys = new Set((planModules ?? []).map((m) => m.module_key));
    const modulesToDisable = (allModules ?? []).filter(
      (m) => !m.is_core && !planKeys.has(m.key),
    );

    if (modulesToDisable.length > 0) {
      const { error: seedError } = await supabase.from("salon_modules").insert(
        modulesToDisable.map((m) => ({
          salon_id: salon.id,
          module_key: m.key,
          enabled: false,
        })),
      );
      if (seedError) {
        return { success: false, error: "Empresa criada mas módulos não configurados. Contate o suporte." };
      }
    }
  }

  return { success: true, tempPassword, salonName: name };
}
