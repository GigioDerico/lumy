import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { createServerClient, createServiceRoleClient } from "@/lib/supabase/server";
import type { ComandasBoard, ComandaCard } from "@/features/comandas/types";

const ALLOWED_ROLES = ["admin", "receptionist", "professional"] as const;

const BoardQuerySchema = z.object({
  startDate: z.string().datetime(),
  endDate: z.string().datetime(),
});

async function getAuthenticatedProfile() {
  const supabase = await createServerClient();
  const {
    data: { user },
    error: sessionError,
  } = await supabase.auth.getUser();

  if (sessionError || !user) {
    return { user: null, profile: null, unauthorized: true as const };
  }

  const adminClient = createServiceRoleClient();

  const { data: profile, error: profileError } = await adminClient
    .from("profiles")
    .select("role, salon_id, user_id")
    .eq("user_id", user.id)
    .maybeSingle<{ role: string; salon_id: string; user_id: string }>();

  if (profileError || !profile) {
    return { user: null, profile: null, unauthorized: true as const };
  }

  if (!(ALLOWED_ROLES as readonly string[]).includes(profile.role)) {
    return { user, profile, unauthorized: false as const, forbidden: true as const };
  }

  return { user, profile, unauthorized: false as const, forbidden: false as const };
}

type RpcRow = {
  id: string;
  publicId: number;
  customerId: string | null;
  customerName: string | null;
  appointmentId: string | null;
  scheduledTime: string | null;
  openTime: string;
  status: string;
  services: string[];
  professionalName: string | null;
  totalAmount: number; // centavos
};

type RpcResult = {
  kpis: {
    abertas: number;
    emAtendimento: number;
    fechadas: number;
    faturamento: number; // centavos
    faturamentoTotal: number; // centavos
    faturamentoAnterior: number; // centavos
  };
  board: {
    abertas: RpcRow[];
    emAtendimento: RpcRow[];
    fechadas: RpcRow[];
  };
};

function mapCard(row: RpcRow): ComandaCard {
  return {
    id: row.id,
    publicId: row.publicId,
    cmdNumber: `CMD-${row.publicId.toString().padStart(4, "0")}`,
    customerId: row.customerId,
    customerName: row.customerName,
    appointmentId: row.appointmentId,
    scheduledTime: row.scheduledTime,
    openTime: row.openTime,
    status: row.status as ComandaCard["status"],
    services: row.services ?? [],
    professionalName: row.professionalName,
    totalAmount: row.totalAmount, // mantém em centavos
  };
}

export async function GET(request: NextRequest) {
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

  const { searchParams } = new URL(request.url);
  const parsed = BoardQuerySchema.safeParse({
    startDate: searchParams.get("startDate"),
    endDate: searchParams.get("endDate"),
  });

  if (!parsed.success) {
    return NextResponse.json(
      { error: "validation_error", details: parsed.error.issues[0]?.message },
      { status: 400 }
    );
  }

  const adminClient = createServiceRoleClient();

  // Todos os papéis (inclusive profissional) veem todas as comandas do salão.
  try {
    const { data, error } = await adminClient.rpc("get_comandas_board", {
      p_salon_id: auth.profile.salon_id,
      p_start_date: parsed.data.startDate,
      p_end_date: parsed.data.endDate,
      p_employee_id: null,
    });

    if (error) throw error;

    const rpc = data as unknown as RpcResult;

    const result: ComandasBoard = {
      kpis: {
        abertas: rpc.kpis.abertas,
        emAtendimento: rpc.kpis.emAtendimento,
        fechadas: rpc.kpis.fechadas,
        faturamento: rpc.kpis.faturamento,
        faturamentoTotal: rpc.kpis.faturamentoTotal,
        faturamentoAnterior: rpc.kpis.faturamentoAnterior,
      },
      board: {
        abertas: (rpc.board.abertas ?? []).map(mapCard),
        emAtendimento: (rpc.board.emAtendimento ?? []).map(mapCard),
        fechadas: (rpc.board.fechadas ?? []).map(mapCard),
      },
    };

    return NextResponse.json(result);
  } catch (err) {
    console.error("[/api/comandas/board] RPC error:", err);
    return NextResponse.json({ error: "internal_error" }, { status: 500 });
  }
}
