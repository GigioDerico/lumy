"use server";

import { revalidatePath } from "next/cache";

import { createServerClient } from "@/lib/supabase/server";

import { updateProfileSchema, type UpdateProfileInput } from "../schemas/perfil-schemas";

type UpdateProfileResult =
  | { success: true }
  | { success: false; error: string };

export async function updateProfile(input: UpdateProfileInput): Promise<UpdateProfileResult> {
  const parsed = updateProfileSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? "Dados inválidos" };
  }

  const { name, avatar_url } = parsed.data;

  const supabase = await createServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, error: "Não autenticado" };
  }

  const updateData: { name: string; avatar_url?: string } = { name };
  if (avatar_url !== undefined && avatar_url !== "") {
    updateData.avatar_url = avatar_url;
  }

  const { error } = await supabase
    .from("profiles")
    .update(updateData)
    .eq("user_id", user.id);

  if (error) {
    console.error("update-profile error", error);
    return { success: false, error: "Erro ao salvar perfil" };
  }

  revalidatePath("/perfil");
  revalidatePath("/", "layout");

  return { success: true };
}
