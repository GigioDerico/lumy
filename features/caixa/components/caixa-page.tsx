"use client";

import { useState } from "react";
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

      <AbrirCaixaDialog open={showOpenDialog} onOpenChange={setShowOpenDialog} />
      <SangriaCaixaDialog open={showSangriaDialog} onOpenChange={setShowSangriaDialog} />
    </div>
  );
}
