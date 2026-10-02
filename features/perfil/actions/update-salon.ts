"use server";

import { revalidatePath } from "next/cache";

import { createServerClient, createServiceRoleClient } from "@/lib/supabase/server";

import { updateSalonSchema, type UpdateSalonInput } from "../schemas/perfil-schemas";

type UpdateSalonResult =
  | { success: true }
  | { success: false; error: string };

export async function updateSalon(input: UpdateSalonInput): Promise<UpdateSalonResult> {
  const parsed = updateSalonSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? "Dados inválidos" };
  }

  const { name, professional_service_prices_visible } = parsed.data;

  const supabase = await createServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, error: "Não autenticado" };
  }

  const admin = createServiceRoleClient();
  const { data: profile } = await admin
    .from("profiles")
    .select("role, salon_id")
    .eq("user_id", user.id)
    .maybeSingle<{ role: string; salon_id: string }>();

  if (!profile || profile.role !== "admin") {
    return { success: false, error: "Sem permissão" };
  }

  const { error } = await admin
    .from("salons")
    .update({
      name,
      ...(professional_service_prices_visible !== undefined
        ? { professional_service_prices_visible }
        : {}),
    })
    .eq("id", profile.salon_id)
    .select("id")
    .single();

  if (error) {
    console.error("update-salon error", error);
    return { success: false, error: "Erro ao salvar dados do salão" };
  }

  revalidatePath("/perfil");
  revalidatePath("/mobile/ganhos");

  return { success: true };
}
