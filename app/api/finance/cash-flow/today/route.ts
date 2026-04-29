import { NextResponse } from "next/server";

import type { CashFlowTodayResponse } from "@/features/finance/types";
import { createServerClient, createServiceRoleClient } from "@/lib/supabase/server";

const ALLOWED_ROLES = ["admin", "receptionist"] as const;

type ProfileRow = {
  role: string;
  salon_id: string;
};

type RpcPaymentMethod = {
  entrada: number;
  saida: number;
  saldo: number;
};

type RpcOkData = {
  date: string;
  entradas_cents: {
    dinheiro: number;
    pix: number;
    cartao: number;
    total: number;
  };
  saidas_cents: {
    vales_pagos: number;
    despesas: number;
    total: number;
  };
  lucro_liquido_cents: number;
  por_forma_pagamento_cents: {
    dinheiro: RpcPaymentMethod;
    pix: RpcPaymentMethod;
    cartao: RpcPaymentMethod;
  };
  timestamp: string;
};

type RpcResult = { status: "ok"; data: RpcOkData };

const centsToReais = (cents: number) => Math.round(cents) / 100;

async function getAuthenticatedProfile() {
  const supabase = await createServerClient();
  const {
    data: { user },
    error: sessionError,
  } = await supabase.auth.getUser();

  if (sessionError || !user) {
    return { profile: null, unauthorized: true as const, forbidden: false as const };
  }

  const adminClient = createServiceRoleClient();
  const { data: profile, error: profileError } = await adminClient
    .from("profiles")
    .select("role, salon_id")
    .eq("user_id", user.id)
    .maybeSingle<ProfileRow>();

  if (profileError || !profile) {
    return { profile: null, unauthorized: true as const, forbidden: false as const };
  }

  if (!(ALLOWED_ROLES as readonly string[]).includes(profile.role)) {
    return { profile, unauthorized: false as const, forbidden: true as const };
  }

  return { profile, unauthorized: false as const, forbidden: false as const };
}

export async function GET() {
  const auth = await getAuthenticatedProfile();
  if (auth.unauthorized) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  if (auth.forbidden) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }
  if (!auth.profile) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const adminClient = createServiceRoleClient();

  try {
    const { data: rawResult, error: rpcError } = await adminClient.rpc("get_cash_flow_today", {
      p_salon_id: auth.profile.salon_id,
    });

    if (rpcError) throw rpcError;

    const result = rawResult as RpcResult | null;
    if (!result || result.status !== "ok") {
      return NextResponse.json({ error: "internal_error" }, { status: 500 });
    }

    const response: CashFlowTodayResponse = {
      date: result.data.date,
      entradas: {
        dinheiro: centsToReais(result.data.entradas_cents.dinheiro),
        pix: centsToReais(result.data.entradas_cents.pix),
        cartao: centsToReais(result.data.entradas_cents.cartao),
        total: centsToReais(result.data.entradas_cents.total),
      },
      saidas: {
        vales_pagos: centsToReais(result.data.saidas_cents.vales_pagos),
        despesas: centsToReais(result.data.saidas_cents.despesas),
        total: centsToReais(result.data.saidas_cents.total),
      },
      lucro_liquido: centsToReais(result.data.lucro_liquido_cents),
      por_forma_pagamento: {
        dinheiro: {
          entrada: centsToReais(result.data.por_forma_pagamento_cents.dinheiro.entrada),
          saida: centsToReais(result.data.por_forma_pagamento_cents.dinheiro.saida),
          saldo: centsToReais(result.data.por_forma_pagamento_cents.dinheiro.saldo),
        },
        pix: {
          entrada: centsToReais(result.data.por_forma_pagamento_cents.pix.entrada),
          saida: centsToReais(result.data.por_forma_pagamento_cents.pix.saida),
          saldo: centsToReais(result.data.por_forma_pagamento_cents.pix.saldo),
        },
        cartao: {
          entrada: centsToReais(result.data.por_forma_pagamento_cents.cartao.entrada),
          saida: centsToReais(result.data.por_forma_pagamento_cents.cartao.saida),
          saldo: centsToReais(result.data.por_forma_pagamento_cents.cartao.saldo),
        },
      },
      timestamp: result.data.timestamp,
    };

    return NextResponse.json(response, { status: 200 });
  } catch {
    return NextResponse.json({ error: "internal_error" }, { status: 500 });
  }
}
