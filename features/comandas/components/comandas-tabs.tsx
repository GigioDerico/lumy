"use client";

import { useState } from "react";

import type { ComandasBoard } from "../types";
import { ComandaCard } from "./comanda-card";
import { ComandaDetailDialog } from "./comanda-detail-dialog";
import { FecharComandaDialog } from "./fechar-comanda-dialog";

type TabKey = keyof ComandasBoard["board"];

const TABS: { key: TabKey; label: string }[] = [
  { key: "abertas", label: "Abertas" },
  { key: "emAtendimento", label: "Em Atendimento" },
  { key: "fechadas", label: "Fechadas" },
];

const TAB_COLOR: Record<TabKey, string> = {
  abertas: "bg-blue-100 text-blue-700",
  emAtendimento: "bg-amber-100 text-amber-700",
  fechadas: "bg-emerald-100 text-emerald-700",
};

const EMPTY_MESSAGE: Record<TabKey, string> = {
  abertas: "Nenhuma comanda aberta",
  emAtendimento: "Nenhuma comanda em atendimento",
  fechadas: "Nenhuma comanda fechada",
};

interface ComandasTabsProps {
  board: ComandasBoard["board"];
  isLoading?: boolean;
  viewerRole?: "admin" | "professional" | "receptionist" | null;
  viewerEmployeeId?: number | null;
}

export function ComandasTabs({ board, isLoading, viewerRole, viewerEmployeeId }: ComandasTabsProps) {
  const [activeTab, setActiveTab] = useState(0);
  const [selectedComandaId, setSelectedComandaId] = useState<string | null>(null);
  const [paymentTarget, setPaymentTarget] = useState<{ id: string; total: number } | null>(null);

  const currentKey = TABS[activeTab].key;
  const cards = board[currentKey];

  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="flex gap-2 overflow-x-auto pb-1">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-9 w-28 shrink-0 animate-pulse rounded-lg bg-muted" />
          ))}
        </div>
        <div className="flex flex-col gap-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-40 animate-pulse rounded-xl bg-muted" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="mb-4 flex gap-1 overflow-x-auto border-b border-border pb-px">
        {TABS.map((tab, i) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setActiveTab(i)}
            className={`relative flex shrink-0 items-center gap-2 px-4 py-2.5 text-sm font-medium transition-colors min-h-[44px] ${
              i === activeTab
                ? "text-foreground"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            {tab.label}
            <span
              className={`inline-flex size-5 items-center justify-center rounded-full text-xs font-bold ${TAB_COLOR[tab.key]}`}
            >
              {board[tab.key].length}
            </span>
            {i === activeTab && (
              <span className="absolute bottom-0 left-0 right-0 h-0.5 rounded-full bg-primary" />
            )}
          </button>
        ))}
      </div>

      {cards.length === 0 ? (
        <div className="flex h-32 items-center justify-center rounded-xl border border-dashed border-border">
          <p className="text-sm text-muted-foreground">{EMPTY_MESSAGE[currentKey]}</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4">
          {cards.map((c) => (
            <ComandaCard
              key={c.id}
              comanda={c}
              onClick={() => setSelectedComandaId(c.id)}
              onRequestPayment={(id, total) => setPaymentTarget({ id, total })}
            />
          ))}
        </div>
      )}

      {selectedComandaId && (
        <ComandaDetailDialog
          comandaId={selectedComandaId}
          onClose={() => setSelectedComandaId(null)}
          viewerRole={viewerRole}
          viewerEmployeeId={viewerEmployeeId}
        />
      )}

      {paymentTarget && (
        <FecharComandaDialog
          comandaId={paymentTarget.id}
          totalAmount={paymentTarget.total}
          isOpen={true}
          onClose={() => setPaymentTarget(null)}
        />
      )}
    </>
  );
}
