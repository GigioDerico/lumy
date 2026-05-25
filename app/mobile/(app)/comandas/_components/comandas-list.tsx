"use client";

import { useQuery } from "@tanstack/react-query";

import { MobileHeader } from "@/components/mobile/mobile-header";

import { ComandaCardMobile } from "./comanda-card-mobile";

type ApiComanda = {
  id: string;
  publicId: number;
  cmdNumber: string;
  customerName: string;
  status: "em_aberto" | "em_atendimento" | "finalizada";
  totalAmount: number;
  openTime: string;
  services: string[];
};

type ApiResponse = {
  comandas: ApiComanda[];
};

function formatCurrency(centavos: number) {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: 0,
  }).format(centavos / 100);
}

async function fetchComandas(): Promise<ApiComanda[]> {
  const response = await fetch("/api/mobile/comandas");
  if (!response.ok) {
    throw new Error("failed_to_fetch_comandas");
  }
  const payload = (await response.json()) as ApiResponse;
  return payload.comandas;
}

export function ComandasList() {
  const { data: comandas, isLoading, error } = useQuery({
    queryKey: ["mobile", "comandas"],
    queryFn: fetchComandas,
  });

  const list = comandas ?? [];
  const openComandas = list.filter((c) => c.status !== "finalizada");
  const openCount = openComandas.length;
  const totalOpen = openComandas.reduce((sum, c) => sum + c.totalAmount, 0);

  return (
    <div>
      <MobileHeader title="Comandas" />

      <div className="space-y-4 px-4 pb-4">
        <section className="grid grid-cols-2 gap-2">
          <div className="min-h-[72px] rounded-2xl border border-[#E7E1DC] bg-white p-3 text-center">
            <p className="text-lg font-bold text-[#1F2937]">{openCount}</p>
            <p className="text-[10px] text-[#667085]">Disponíveis</p>
          </div>
          <div className="min-h-[72px] min-w-0 rounded-2xl border border-[#E7E1DC] bg-white p-3 text-center">
            <p className="truncate text-sm font-bold text-[#1F2937]">{formatCurrency(totalOpen)}</p>
            <p className="text-[10px] text-[#667085]">Total aberto</p>
          </div>
        </section>

        {isLoading ? (
          <div className="flex flex-col items-center gap-2 py-12 text-center">
            <p className="text-sm text-[#667085]">Carregando comandas...</p>
          </div>
        ) : error ? (
          <div className="flex flex-col items-center gap-2 py-12 text-center">
            <p className="text-sm text-[#DC3545]">Erro ao carregar comandas.</p>
          </div>
        ) : list.length === 0 ? (
          <div className="flex flex-col items-center gap-2 py-12 text-center">
            <p className="text-sm font-medium text-[#1F2937]">Nenhuma comanda</p>
            <p className="text-xs text-[#667085]">Sem comandas disponíveis.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {list.map((comanda) => (
              <ComandaCardMobile key={comanda.id} comanda={comanda} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
