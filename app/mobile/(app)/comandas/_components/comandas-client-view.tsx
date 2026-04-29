"use client";

import { useMemo, useState } from "react";

import type { ComandaCard } from "@/features/comandas/types";

import { ComandaCardMobile } from "./comanda-card-mobile";
import { ComandaFilterChips } from "./comanda-filter-chips";

type Filter = "todas" | "em_atendimento" | "em_aberto";

export function ComandasClientView({
  abertas,
  emAtendimento,
}: {
  abertas: ComandaCard[];
  emAtendimento: ComandaCard[];
}) {
  const [filter, setFilter] = useState<Filter>("todas");

  const filtered = useMemo(() => {
    if (filter === "em_atendimento") return emAtendimento;
    if (filter === "em_aberto") return abertas;
    return [...emAtendimento, ...abertas];
  }, [abertas, emAtendimento, filter]);

  return (
    <div className="space-y-3">
      <ComandaFilterChips active={filter} onChange={setFilter} />

      {filtered.length === 0 ? (
        <div className="flex flex-col items-center gap-2 py-12 text-center">
          <p className="text-sm font-medium text-[#1F2937]">Nenhuma comanda</p>
          <p className="text-xs text-[#667085]">
            {filter === "todas" ? "Sem comandas abertas hoje." : "Nenhuma nesta categoria."}
          </p>
        </div>
      ) : (
        filtered.map((comanda) => <ComandaCardMobile key={comanda.id} comanda={comanda} />)
      )}
    </div>
  );
}
