"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { useState } from "react";

import { MobileHeader } from "@/components/mobile/mobile-header";

import { ComandaCardMobile } from "./comanda-card-mobile";
import { ComandaFilterChips, type StatusFilter } from "./comanda-filter-chips";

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

function getBrDateStr(date: Date): string {
  const br = new Date(date.getTime() - 3 * 60 * 60 * 1000);
  return br.toISOString().slice(0, 10);
}

function dayRange(date: Date): { start: string; end: string } {
  const ds = getBrDateStr(date);
  return { start: `${ds}T00:00:00-03:00`, end: `${ds}T23:59:59-03:00` };
}

async function fetchComandas(date: Date, statuses: StatusFilter[]): Promise<ApiComanda[]> {
  const range = dayRange(date);
  const params = new URLSearchParams({
    startDate: range.start,
    endDate: range.end,
    status: statuses.join(","),
  });
  const response = await fetch(`/api/mobile/comandas?${params.toString()}`);
  if (!response.ok) {
    throw new Error("failed_to_fetch_comandas");
  }
  const payload = (await response.json()) as ApiResponse;
  return payload.comandas;
}

export function ComandasList() {
  const today = new Date();
  const [selectedDate, setSelectedDate] = useState<Date>(today);
  const [activeFilters, setActiveFilters] = useState<StatusFilter[]>(["em_aberto", "em_atendimento"]);
  const isToday = getBrDateStr(selectedDate) === getBrDateStr(today);

  const { data: comandas, isLoading, error } = useQuery({
    queryKey: ["mobile", "comandas", getBrDateStr(selectedDate), activeFilters.join(",")],
    queryFn: () => fetchComandas(selectedDate, activeFilters),
  });

  const list = comandas ?? [];
  const openComandas = list.filter((c) => c.status !== "finalizada");
  const openCount = openComandas.length;
  const totalOpen = openComandas.reduce((sum, c) => sum + c.totalAmount, 0);

  function goDay(delta: number) {
    const d = new Date(selectedDate);
    d.setDate(d.getDate() + delta);
    setSelectedDate(d);
  }

  return (
    <div className="mx-auto min-h-dvh w-full max-w-[480px]">
      <MobileHeader
        title="Comanda"
        subtitle="Atendimento pelo celular"
        rightSlot={
          <Link
            href="/mobile/comandas/nova"
            aria-label="Nova comanda"
            className="flex h-11 min-w-11 items-center justify-center rounded-2xl bg-primary px-3 text-sm font-semibold text-white shadow-sm active:bg-primary-hover"
          >
            <Plus className="size-5" aria-hidden="true" />
            <span className="ml-1.5 hidden min-[360px]:inline">Nova comanda</span>
          </Link>
        }
      />

      <div className="space-y-4 px-4 pb-4">
        <section className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => goDay(-1)}
            className="flex size-11 items-center justify-center rounded-full border border-border bg-card text-muted-foreground active:bg-background"
            aria-label="Dia anterior"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="size-4">
              <path d="M15 18l-6-6 6-6" />
            </svg>
          </button>
          <div className="flex items-center gap-2">
            <span className="text-sm font-semibold text-foreground">
              {isToday ? "Hoje" : getBrDateStr(selectedDate).split("-").reverse().join("/")}
            </span>
            {!isToday && (
              <button
                type="button"
                onClick={() => setSelectedDate(today)}
                className="min-h-11 rounded-full border border-primary px-3 text-[11px] font-medium text-primary"
              >
                Hoje
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={() => goDay(1)}
            disabled={isToday}
            className="flex size-11 items-center justify-center rounded-full border border-border bg-card text-muted-foreground active:bg-background disabled:opacity-30"
            aria-label="Próximo dia"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="size-4">
              <path d="M9 18l6-6-6-6" />
            </svg>
          </button>
        </section>

        <ComandaFilterChips activeFilters={activeFilters} onChange={setActiveFilters} />

        <section className="rounded-2xl border border-border bg-gradient-to-br from-card to-surface-command p-3 shadow-sm">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-semibold uppercase text-primary">Fila de comandas</p>
              <p className="mt-0.5 truncate text-sm text-muted-foreground">Operação agora</p>
            </div>
          </div>

          <div className="mt-3 grid grid-cols-2 gap-2">
            <div className="min-h-[72px] rounded-2xl border border-border bg-card p-3">
              <p className="text-xl font-bold text-foreground">{openCount}</p>
              <p className="text-[11px] text-muted-foreground">comandas abertas</p>
            </div>
            <div className="min-h-[72px] min-w-0 rounded-2xl border border-border bg-card p-3">
              <p className="truncate text-base font-bold text-foreground">{formatCurrency(totalOpen)}</p>
              <p className="text-[11px] text-muted-foreground">total aberto</p>
            </div>
          </div>
        </section>

        {isLoading ? (
          <div className="flex flex-col items-center gap-2 py-12 text-center">
            <p className="text-sm text-muted-foreground">Carregando comandas...</p>
          </div>
        ) : error ? (
          <div className="flex flex-col items-center gap-2 py-12 text-center">
            <p className="text-sm text-[#DC3545]">Erro ao carregar comandas.</p>
          </div>
        ) : list.length === 0 ? (
          <div className="flex flex-col items-center gap-2 py-12 text-center">
            <p className="text-sm font-medium text-foreground">Nenhuma comanda</p>
            <p className="text-xs text-muted-foreground">Sem comandas disponíveis.</p>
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
