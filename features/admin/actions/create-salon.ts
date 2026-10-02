"use server";

import { randomBytes } from "crypto";
import { revalidatePath } from "next/cache";
import type { AuthError } from "@supabase/supabase-js";
import { createServiceRoleClient } from "@/lib/supabase/server";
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

const isEmailAlreadyExistsError = (error: AuthError) =>
  error.code === "user_already_exists" ||
  error.code === "email_exists" ||
  error.message.toLowerCase().includes("already registered") ||
  error.message.toLowerCase().includes("already exists");

const hasValidRegistrationResult = (value: unknown): value is { salon_id: string } =>
  typeof value === "object" &&
  value !== null &&
  "salon_id" in value &&
  typeof value.salon_id === "string" &&
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value.salon_id);

// PostgREST reports fetch/network failures with status 0; they do not prove
// that PostgreSQL rolled back. SQLSTATE means PostgreSQL rejected the call;
// PGRST202 means the RPC was not found and therefore was not executed.
const isDefinitiveRpcError = (code: string | undefined, status: number | null) =>
  status !== null &&
  status > 0 &&
  (Boolean(code && code !== "00000" && /^[0-9A-Z]{5}$/.test(code)) || code === "PGRST202");

export async function createSalonWithAdmin(
  _prev: CreateSalonState,
  formData: FormData,
): Promise<CreateSalonState> {
  if (!(await isPlatformAdmin())) {
    return { success: false, error: "Sem permissão." };
  }

  const parsed = CreateSalonSchema.safeParse({
    admin_name: formData.get("admin_name"),
    name: formData.get("name"),
    email: formData.get("email"),
    plan_id: formData.get("plan_id") || null,
    business_type: formData.get("business_type") ?? undefined,
    visual_theme: formData.get("visual_theme") ?? undefined,
  });

  if (!parsed.success) {
    const msg = parsed.error.issues[0]?.message ?? "Dados inválidos.";
    return { success: false, error: msg };
  }

  const { admin_name, name, email, plan_id, business_type, visual_theme } = parsed.data;
  const tempPassword = generateTempPassword();
  const serviceClient = createServiceRoleClient();

  // 1. Criar usuário no Auth
  const { data: authData, error: authError } = await serviceClient.auth.admin.createUser({
    email,
    password: tempPassword,
    email_confirm: true,
  });

  if (authError) {
    console.error("[createSalonWithAdmin] auth.admin.createUser error", {
      code: authError.code,
      status: authError.status,
    });
    if (isEmailAlreadyExistsError(authError)) {
      return { success: false, error: "E-mail já cadastrado no sistema." };
    }
    return { success: false, error: "Erro ao criar usuário. Tente novamente." };
  }

  if (!authData.user) {
    console.error("[createSalonWithAdmin] authData.user é null após createUser");
    return { success: false, error: "Erro ao criar usuário. Tente novamente." };
  }

  const userId = authData.user.id;

  // 2. Criar empresa + profile pela RPC atômica, incluindo tipo e identidade visual.
  let rpcData: unknown = null;
  let rpcError: { code?: string } | null = null;
  let rpcStatus: number | null = null;
  let rpcThrew = false;
  try {
    const result = await serviceClient.rpc("register_establishment_admin_by_platform", {
      p_user_id: userId,
      p_name: admin_name,
      p_salon_name: name,
      p_plan_id: plan_id,
      p_business_type: business_type,
      p_visual_theme: visual_theme,
    });
    rpcData = result.data;
    rpcError = result.error;
    rpcStatus = result.status;
  } catch (rpcThrown) {
    rpcThrew = true;
    console.error("[createSalonWithAdmin] establishment registration RPC threw", {
      errorType: rpcThrown instanceof Error ? rpcThrown.name : "Unknown error",
      userId,
    });
  }

  const ambiguousOutcome = () => {
    console.error("[createSalonWithAdmin] register_establishment_admin_by_platform error", {
      code: rpcError?.code,
      status: rpcStatus,
      outcome: rpcThrew
        ? "request-threw"
        : rpcError
          ? "response-not-definitive"
          : "invalid-success-payload",
      userId,
    });
    return {
      success: false,
      error: "Não foi possível confirmar o resultado da criação. Confira a lista de empresas e contate o suporte antes de repetir; o usuário de acesso pode já existir.",
    } as const;
  };

  if (rpcThrew) {
    return ambiguousOutcome();
  }

  if (rpcError && !isDefinitiveRpcError(rpcError.code, rpcStatus)) {
    return ambiguousOutcome();
  }

  if (rpcError) {
    console.error("[createSalonWithAdmin] register_establishment_admin_by_platform returned a definitive error", {
      code: rpcError?.code,
      status: rpcStatus,
      userId,
    });
    let rollbackFailed = false;
    try {
      const { error: rollbackError } = await serviceClient.auth.admin.deleteUser(userId);
      if (rollbackError) {
        rollbackFailed = true;
        console.error("[createSalonWithAdmin] auth user compensation failed", {
          code: rollbackError.code,
          status: rollbackError.status,
          userId,
        });
      }
    } catch (rollbackError) {
      rollbackFailed = true;
      console.error("[createSalonWithAdmin] auth user compensation threw", {
        errorType: rollbackError instanceof Error ? rollbackError.name : "Unknown error",
        userId,
      });
    }
    return {
      success: false,
      error: rollbackFailed
        ? "Falha na limpeza automática. Não tente criar novamente; contate o suporte."
        : "A empresa não foi criada. Você pode conferir a lista de empresas antes de tentar novamente.",
    };
  }

  if (!hasValidRegistrationResult(rpcData)) {
    // A successful HTTP status with no usable salon_id does not prove that
    // the RPC failed; leave Auth intact so a committed salon is not orphaned.
    return ambiguousOutcome();
  }

  const salonId = rpcData.salon_id;

  // 3. Seed salon_modules: desabilitar módulos fora do plano
  if (plan_id) {
    const [{ data: planModules }, { data: allModules }] = await Promise.all([
      serviceClient
        .from("plan_modules")
        .select("module_key")
        .eq("plan_id", plan_id)
        .returns<{ module_key: string }[]>(),
      serviceClient
        .from("modules")
        .select("key, is_core")
        .returns<{ key: string; is_core: boolean }[]>(),
    ]);

    const planKeys = new Set((planModules ?? []).map((m) => m.module_key));
    const modulesToDisable = (allModules ?? []).filter(
      (m) => !m.is_core && !planKeys.has(m.key),
    );

    if (modulesToDisable.length > 0) {
      const { error: seedError } = await serviceClient.from("salon_modules").insert(
        modulesToDisable.map((m) => ({
          salon_id: salonId,
          module_key: m.key,
          enabled: false,
        })),
      );
      if (seedError) {
        console.error("[createSalonWithAdmin] salon_modules seed error", {
          code: seedError.code,
          message: seedError.message,
          details: seedError.details,
          salonId,
          plan_id,
        });
        return { success: false, error: "Empresa criada mas módulos não configurados. Contate o suporte." };
      }
    }
  }

  revalidatePath("/admin/empresas");
  return { success: true, tempPassword, salonName: name };
}
