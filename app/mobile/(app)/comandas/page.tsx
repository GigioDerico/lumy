import Link from "next/link";
import { Plus } from "lucide-react";
import { redirect } from "next/navigation";

import { MobileHeader } from "@/components/mobile/mobile-header";
import type { ComandaCard } from "@/features/comandas/types";
import { getMobileSession } from "@/lib/mobile/auth";
import { createServiceRoleClient } from "@/lib/supabase/server";

import { ComandasClientView } from "./_components/comandas-client-view";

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
  totalAmount: number;
};

type RpcResult = {
  kpis: {
    abertas: number;
    emAtendimento: number;
    fechadas: number;
    faturamento: number;
    faturamentoAnterior: number;
  };
  board: {
    abertas: RpcRow[];
    emAtendimento: RpcRow[];
    fechadas: RpcRow[];
  };
};

function getSpDayBoundsUTC() {
  const spDateStr = new Date().toLocaleDateString("sv", {
    timeZone: "America/Sao_Paulo",
  });
  const start = new Date(`${spDateStr}T00:00:00-03:00`);
  const end = new Date(start.getTime() + 24 * 60 * 60 * 1000);

  return { start: start.toISOString(), end: end.toISOString() };
}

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
    services: row.services,
    professionalName: row.professionalName,
    totalAmount: row.totalAmount,
  };
}

function formatCurrency(centavos: number) {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: 0,
  }).format(centavos / 100);
}

export default async function MobileComandasPage() {
  const session = await getMobileSession();
  if (!session) redirect("/mobile/login");

  const { start, end } = getSpDayBoundsUTC();
  const admin = createServiceRoleClient();
  const { data, error } = await admin.rpc("get_comandas_board", {
    p_salon_id: session.salonId,
    p_start_date: start,
    p_end_date: end,
    p_employee_id: null,
  });

  if (error) {
    console.error("[mobile/comandas]", error);
  }

  const rpc = (data as RpcResult | null) ?? null;
  const abertas = (rpc?.board.abertas ?? []).map(mapCard);
  const emAtendimento = (rpc?.board.emAtendimento ?? []).map(mapCard);
  const kpis = rpc?.kpis ?? {
    abertas: 0,
    emAtendimento: 0,
    fechadas: 0,
    faturamento: 0,
    faturamentoAnterior: 0,
  };

  return (
    <div>
      <MobileHeader
        title="Comandas"
        rightSlot={
          <Link
            href="/mobile/comandas/nova"
            className="flex h-11 w-11 items-center justify-center rounded-full bg-[#6F2D5C] text-white"
            aria-label="Nova comanda"
          >
            <Plus className="size-5" />
          </Link>
        }
      />

      <div className="space-y-4 px-4 pb-4">
        <div className="grid grid-cols-3 gap-2">
          <div className="flex min-h-[72px] flex-col items-center justify-center rounded-2xl border border-[#E7E1DC] bg-white px-2 py-3">
            <span className="text-lg font-bold text-[#1F2937]">{kpis.abertas}</span>
            <span className="text-center text-[10px] text-[#667085]">Abertas</span>
          </div>
          <div className="flex min-h-[72px] flex-col items-center justify-center rounded-2xl border border-[#E7E1DC] bg-white px-2 py-3">
            <span className="text-lg font-bold text-[#1F2937]">{kpis.emAtendimento}</span>
            <span className="text-center text-[10px] text-[#667085]">Em atendimento</span>
          </div>
          <div className="flex min-h-[72px] flex-col items-center justify-center rounded-2xl border border-[#E7E1DC] bg-white px-2 py-3">
            <span className="text-sm font-bold text-[#1F2937]">{formatCurrency(kpis.faturamento)}</span>
            <span className="text-center text-[10px] text-[#667085]">Faturamento</span>
          </div>
        </div>

        <ComandasClientView abertas={abertas} emAtendimento={emAtendimento} />
      </div>
    </div>
  );
}
