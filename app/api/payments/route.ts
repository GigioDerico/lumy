import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import type { RegisterPaymentResponse } from "@/features/commands/types";
import { createServerClient, createServiceRoleClient } from "@/lib/supabase/server";

const ALLOWED_ROLES = ["admin", "receptionist"] as const;

const RegisterPaymentBodySchema = z.object({
  comanda_id: z.number().int().positive("comanda_id inválido"),
  payment_method: z.enum(["Dinheiro", "PIX", "Cartão"]),
  amount: z.number().positive("amount deve ser maior que zero").finite("amount inválido"),
  reference: z.string().trim().min(1).max(255).optional(),
});

type ProfileRow = {
  role: string;
  salon_id: string;
};

type RegisterPaymentRpcOk = {
  status: "ok";
  data: RegisterPaymentResponse;
};

type RegisterPaymentRpcResult =
  | RegisterPaymentRpcOk
  | { status: "not_found" }
  | { status: "already_paid" }
  | { status: "invalid_amount" }
  | { status: "invalid_payment_method" };

async function getAuthenticatedProfile() {
  const supabase = await createServerClient();
  const {
    data: { user },
    error: sessionError,
  } = await supabase.auth.getUser();

  if (sessionError || !user) {
    return { user: null, profile: null, unauthorized: true as const, forbidden: false as const };
  }

  const adminClient = createServiceRoleClient();
  const { data: profile, error: profileError } = await adminClient
    .from("profiles")
    .select("role, salon_id")
    .eq("user_id", user.id)
    .maybeSingle<ProfileRow>();

  if (profileError || !profile) {
    return { user: null, profile: null, unauthorized: true as const, forbidden: false as const };
  }

  if (!(ALLOWED_ROLES as readonly string[]).includes(profile.role)) {
    return { user, profile, unauthorized: false as const, forbidden: true as const };
  }

  return { user, profile, unauthorized: false as const, forbidden: false as const };
}

export async function POST(request: NextRequest) {
  const rawBody = (await request.json().catch(() => null)) as unknown;
  const parsedBody = RegisterPaymentBodySchema.safeParse(rawBody ?? {});
  if (!parsedBody.success) {
    return NextResponse.json(
      { error: "validation_error", details: parsedBody.error.issues[0]?.message },
      { status: 400 }
    );
  }

  const auth = await getAuthenticatedProfile();
  if (auth.unauthorized) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  if (auth.forbidden) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }
  if (!auth.profile || !auth.user) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const amountInCents = Math.round(parsedBody.data.amount * 100);

  const adminClient = createServiceRoleClient();

  try {
    const { data: rpcData, error: rpcError } = await adminClient.rpc("register_cashier_payment", {
      p_ticket_public_id: parsedBody.data.comanda_id,
      p_salon_id: auth.profile.salon_id,
      p_user_id: auth.user.id,
      p_payment_method: parsedBody.data.payment_method,
      p_amount: amountInCents,
    });

    if (rpcError) {
      throw rpcError;
    }

    const result = rpcData as RegisterPaymentRpcResult | null;

    if (!result) {
      return NextResponse.json({ error: "internal_error" }, { status: 500 });
    }

    switch (result.status) {
      case "ok": {
        const response: RegisterPaymentResponse = {
          ...result.data,
          recorded_by: auth.user.email ?? auth.user.id,
        };

        return NextResponse.json(response, { status: 201 });
      }
      case "not_found":
        return NextResponse.json({ error: "comanda_not_found" }, { status: 404 });
      case "already_paid":
        return NextResponse.json({ error: "already_paid" }, { status: 409 });
      case "invalid_amount":
        return NextResponse.json({ error: "invalid_amount" }, { status: 422 });
      case "invalid_payment_method":
        return NextResponse.json(
          { error: "validation_error", details: "payment_method inválido" },
          { status: 400 }
        );
      default:
        return NextResponse.json({ error: "internal_error" }, { status: 500 });
    }
  } catch {
    return NextResponse.json({ error: "internal_error" }, { status: 500 });
  }
}
