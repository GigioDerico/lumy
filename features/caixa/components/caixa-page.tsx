"use client";

import { useState } from "react";
import { Lock, Wallet } from "lucide-react";
import { toast } from "sonner";

import { useCashierSummaryToday, useOpenCommands } from "@/features/commands";
import { useSessionCommands } from "@/features/caixa/hooks/use-session-commands";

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

  const isCashOpen =
    summaryQuery.data?.cash_open != null && !summaryQuery.data?.closed;
  const isCashClosed = summaryQuery.data?.closed === true;

  const sessionCommandsQuery = useSessionCommands(isCashClosed);

  const [showOpenDialog, setShowOpenDialog] = useState(false);
  const [showSangriaDialog, setShowSangriaDialog] = useState(false);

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
          void sessionCommandsQuery.refetch();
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

  const showCommandas = isCashOpen || isCashClosed;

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

      {!summaryQuery.isLoading && !isCashOpen && !isCashClosed && (
        <div className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-border/50 bg-muted/30 px-4 py-16 text-center">
          <span className="flex size-14 items-center justify-center rounded-full bg-muted">
            <Wallet className="size-7 text-muted-foreground" />
          </span>
          <p className="mt-4 text-base font-semibold text-foreground">Caixa não aberto</p>
          <p className="mt-1 max-w-xs text-sm text-muted-foreground">
            É necessário abrir o caixa para visualizar os dados e realizar operações.
          </p>
          <button
            type="button"
            onClick={() => setShowOpenDialog(true)}
            className="mt-6 inline-flex min-h-[44px] items-center gap-2 rounded-full bg-primary px-6 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            <Wallet className="size-4" />
            Abrir caixa agora
          </button>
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
        </>
      )}

      {isCashClosed && (
        <div className="flex items-center gap-3 rounded-2xl border border-border/60 bg-muted/40 px-5 py-4">
          <Lock className="size-5 shrink-0 text-muted-foreground" />
          <p className="text-sm text-muted-foreground">
            O caixa está fechado. Nenhuma operação pode ser realizada.
          </p>
        </div>
      )}

      {showCommandas && (
        <ComandasCaixaList
          isCashClosed={isCashClosed}
          openData={commandsQuery.data}
          openIsLoading={commandsQuery.isLoading}
          openIsError={commandsQuery.isError}
          onRetryOpen={() => void commandsQuery.refetch()}
          onCommandClosed={handleCommandClosed}
          closedData={sessionCommandsQuery.data}
          closedIsLoading={sessionCommandsQuery.isLoading}
          closedIsError={sessionCommandsQuery.isError}
          onRetryClosed={() => void sessionCommandsQuery.refetch()}
        />
      )}

      <AbrirCaixaDialog open={showOpenDialog} onOpenChange={setShowOpenDialog} />
      <SangriaCaixaDialog open={showSangriaDialog} onOpenChange={setShowSangriaDialog} />
    </div>
  );
}
