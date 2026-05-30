import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import type { CloseCommandResponse } from "@/features/commands/types";
import { createServerClient, createServiceRoleClient } from "@/lib/supabase/server";

const ALLOWED_ROLES = ["admin", "receptionist"] as const;

const ParamsSchema = z.object({
  id: z.string().uuid("id da comanda inválido"),
});

const CloseCommandBodySchema = z.object({
  payments: z
    .array(
      z.object({
        method: z.enum(["Dinheiro", "PIX", "Cartão"]),
        amount: z.number().positive().finite(),
      })
    )
    .min(1, "payments deve conter ao menos uma entrada"),
});

type ProfileRow = {
  role: string;
  salon_id: string;
};

type RpcOk = {
  status: "ok";
  data: CloseCommandResponse;
};

type RpcNotFound = { status: "not_found" };
type RpcAlreadyClosed = { status: "already_closed" };
type RpcInvalidAmount = { status: "invalid_amount" };
type RpcAmountMismatch = { status: "amount_mismatch"; expected: number; got: number };

type CloseCommandRpcResult =
  | RpcOk
  | RpcNotFound
  | RpcAlreadyClosed
  | RpcInvalidAmount
  | RpcAmountMismatch;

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

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const parsedParams = ParamsSchema.safeParse(await params);
  if (!parsedParams.success) {
    return NextResponse.json(
      { error: "validation_error", details: "id da comanda inválido" },
      { status: 400 }
    );
  }

  const rawBody = (await request.json().catch(() => null)) as unknown;
  const parsedBody = CloseCommandBodySchema.safeParse(rawBody ?? {});
  if (!parsedBody.success) {
    return NextResponse.json(
      { error: "invalid_payment", details: parsedBody.error.issues[0]?.message },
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

  const paymentsInCents = parsedBody.data.payments.map((payment) => ({
    method: payment.method,
    amount: Math.round(payment.amount * 100),
  }));

  const adminClient = createServiceRoleClient();

  const { data: openSession } = await adminClient
    .from("cashier_day_sessions")
    .select("id")
    .eq("salon_id", auth.profile.salon_id)
    .is("closed_at", null)
    .maybeSingle();

  if (!openSession) {
    return NextResponse.json({ error: "caixa_closed" }, { status: 409 });
  }

  try {
    const { data: rpcData, error: rpcError } = await adminClient.rpc("close_cashier_ticket", {
      p_ticket_id: parsedParams.data.id,
      p_salon_id: auth.profile.salon_id,
      p_user_id: auth.user.id,
      p_payments: paymentsInCents,
    });

    if (rpcError) {
      throw rpcError;
    }

    const result = rpcData as CloseCommandRpcResult | null;

    if (!result) {
      return NextResponse.json({ error: "internal_error" }, { status: 500 });
    }

    switch (result.status) {
      case "ok":
        return NextResponse.json(result.data, { status: 200 });
      case "not_found":
        return NextResponse.json({ error: "comanda_not_found" }, { status: 404 });
      case "already_closed":
        return NextResponse.json({ error: "already_closed" }, { status: 409 });
      case "invalid_amount":
        return NextResponse.json({ error: "invalid_amount" }, { status: 422 });
      case "amount_mismatch":
        return NextResponse.json(
          {
            error: "amount_mismatch",
            expected: Number((result.expected / 100).toFixed(2)),
            got: Number((result.got / 100).toFixed(2)),
          },
          { status: 422 }
        );
      default:
        return NextResponse.json({ error: "internal_error" }, { status: 500 });
    }
  } catch {
    return NextResponse.json({ error: "internal_error" }, { status: 500 });
  }
}
