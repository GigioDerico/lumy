"use client";

import { useState } from "react";
import { Lock, Wallet } from "lucide-react";
import { toast } from "sonner";

import { useCashierSummaryToday, useOpenCommands } from "@/features/commands";

import { AbrirCaixaDialog } from "./abrir-caixa-dialog";
import { CaixaKpiCards } from "./caixa-kpi-cards";
import { CaixaStatusCard } from "./caixa-status-card";
import { ComandasCaixaList } from "./comandas-caixa-list";
import { ResumoPagamentoCards } from "./resumo-pagamento-cards";
import { SangriaCaixaDialog } from "./sangria-caixa-dialog";
import { useCloseCash } from "../hooks/use-close-cash";

export function CaixaPage() {
  const summaryQuery = useCashierSummaryToday();
  const commandsQuery = useOpenCommands();
  const closeCash = useCloseCash();

  const [showOpenDialog, setShowOpenDialog] = useState(false);
  const [showSangriaDialog, setShowSangriaDialog] = useState(false);

  const isCashOpen =
    summaryQuery.data?.cash_open != null && !summaryQuery.data?.closed;
  const isCashClosed = summaryQuery.data?.closed === true;

  function handleCommandClosed() {
    void summaryQuery.refetch();
    void commandsQuery.refetch();
  }

  function handleCloseCash() {
    if (!confirm("Tem certeza que deseja fechar o caixa do dia?")) return;
    closeCash.mutate(
      {},
      {
        onSuccess: () => {
          toast.success("Caixa fechado com sucesso.");
          void summaryQuery.refetch();
        },
        onError: (err: Error) => {
          if (err.message === "not_opened") {
            toast.error("O caixa ainda não foi aberto hoje.");
          } else if (err.message === "already_closed") {
            toast.error("O caixa já está fechado.");
          } else {
            toast.error(err.message ?? "Erro ao fechar caixa.");
          }
        },
      }
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">Caixa</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Controle as comandas e os pagamentos do dia.
        </p>
      </div>

      <CaixaStatusCard
        summary={summaryQuery.data}
        isLoading={summaryQuery.isLoading}
        isError={summaryQuery.isError}
        onRetry={() => void summaryQuery.refetch()}
        onOpenCash={() => setShowOpenDialog(true)}
        onCloseCash={handleCloseCash}
        onSangria={() => setShowSangriaDialog(true)}
      />

      {!summaryQuery.isLoading && !isCashOpen && (
        <div className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-border/50 bg-muted/30 px-4 py-16 text-center">
          <span className="flex size-14 items-center justify-center rounded-full bg-muted">
            {isCashClosed ? (
              <Lock className="size-7 text-muted-foreground" />
            ) : (
              <Wallet className="size-7 text-muted-foreground" />
            )}
          </span>
          <p className="mt-4 text-base font-semibold text-foreground">
            {isCashClosed
              ? "Caixa fechado"
              : "Caixa não aberto"}
          </p>
          <p className="mt-1 max-w-xs text-sm text-muted-foreground">
            {isCashClosed
              ? "O caixa do dia já foi fechado. Nenhuma operação pode ser realizada."
              : "É necessário abrir o caixa para visualizar os dados e realizar operações."}
          </p>
          {!isCashClosed && (
            <button
              type="button"
              onClick={() => setShowOpenDialog(true)}
              className="mt-6 inline-flex min-h-[44px] items-center gap-2 rounded-full bg-primary px-6 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
            >
              <Wallet className="size-4" />
              Abrir caixa agora
            </button>
          )}
        </div>
      )}

      {isCashOpen && (
        <>
          <CaixaKpiCards
            summary={summaryQuery.data}
            isLoading={summaryQuery.isLoading}
            isError={summaryQuery.isError}
          />

          <ResumoPagamentoCards
            summary={summaryQuery.data}
            isLoading={summaryQuery.isLoading}
            isError={summaryQuery.isError}
          />

          <ComandasCaixaList
            data={commandsQuery.data}
            isLoading={commandsQuery.isLoading}
            isError={commandsQuery.isError}
            onRetry={() => void commandsQuery.refetch()}
            onCommandClosed={handleCommandClosed}
          />
        </>
      )}

      <AbrirCaixaDialog open={showOpenDialog} onOpenChange={setShowOpenDialog} />
      <SangriaCaixaDialog open={showSangriaDialog} onOpenChange={setShowSangriaDialog} />
    </div>
  );
}
