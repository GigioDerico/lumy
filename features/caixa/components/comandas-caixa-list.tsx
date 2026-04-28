// features/caixa/components/comandas-caixa-list.tsx
"use client";

import { useState } from "react";
import { Clock, ReceiptText } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import type { OpenCommand, OpenCommandsResponse } from "@/features/commands";

import { FecharComandaCaixaDialog } from "./fechar-comanda-caixa-dialog";

function formatCurrency(value: number): string {
  return value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function formatTime(isoString: string): string {
  return new Date(isoString).toLocaleTimeString("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "America/Sao_Paulo",
  });
}

function statusLabel(status: string): string {
  if (status === "em_aberto") return "Aberta";
  if (status === "em_atendimento") return "Em atendimento";
  if (status === "aguardando_pagamento") return "Aguardando pagamento";
  return status;
}

interface ComandasCaixaListProps {
  data: OpenCommandsResponse | undefined;
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
  onCommandClosed: () => void;
}

function MobileCommandCard({ command, onCloseCommand }: { command: OpenCommand; onCloseCommand: (id: string) => void }) {
  return (
    <article className="rounded-2xl border border-border/60 bg-card p-4 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-foreground">
            {command.customer?.name ?? "Cliente não identificado"}
          </p>
          {command.customer?.phone && <p className="mt-0.5 text-xs text-muted-foreground">{command.customer.phone}</p>}
        </div>
        <span className="rounded-full border border-primary/20 bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary">
          {statusLabel(command.status)}
        </span>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
        <div className="flex items-center gap-2 text-muted-foreground">
          <Clock className="size-4" />
          {formatTime(command.open_time)}
        </div>
        <div className="flex items-center justify-end gap-2 text-muted-foreground">
          <ReceiptText className="size-4" />
          {command.items_count} {command.items_count === 1 ? "item" : "itens"}
        </div>
      </div>

      <div className="mt-4 flex items-center justify-between border-t border-dashed border-border pt-4">
        <span className="text-sm text-muted-foreground">Total</span>
        <span className="text-lg font-semibold text-foreground">{formatCurrency(command.total_amount)}</span>
      </div>

      <Button type="button" className="mt-4 min-h-[44px] w-full rounded-full" onClick={() => onCloseCommand(command.id)}>
        Fechar comanda
      </Button>
    </article>
  );
}

export function ComandasCaixaList({
  data,
  isLoading,
  isError,
  onRetry,
  onCommandClosed,
}: ComandasCaixaListProps) {
  const [selectedCommandId, setSelectedCommandId] = useState<string | null>(null);
  const modalOpen = Boolean(selectedCommandId);

  return (
    <section className="rounded-2xl border border-border/60 bg-card shadow-sm">
      <div className="flex flex-col gap-2 border-b border-border/60 px-5 py-4 sm:flex-row sm:items-center sm:justify-between md:px-6">
        <div>
          <h2 className="text-base font-semibold text-foreground">Comandas abertas</h2>
          <p className="mt-1 text-sm text-muted-foreground">Feche qualquer comanda ativa pelo caixa.</p>
        </div>
        {data && (
          <span className="w-fit rounded-full border border-primary/20 bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
            {data.count} {data.count === 1 ? "aberta" : "abertas"}
          </span>
        )}
      </div>

      {isLoading ? (
        <div className="space-y-3 p-5 md:p-6">
          {[0, 1, 2].map((item) => (
            <Skeleton key={item} className="h-24 rounded-2xl" />
          ))}
        </div>
      ) : isError ? (
        <div className="p-5 md:p-6">
          <div className="rounded-2xl border border-destructive/20 bg-card p-4">
            <p className="text-sm font-semibold text-destructive">Erro ao carregar comandas abertas</p>
            <Button type="button" variant="outline" className="mt-3 min-h-[44px] rounded-full" onClick={onRetry}>
              Tentar novamente
            </Button>
          </div>
        </div>
      ) : !data || data.open_commands.length === 0 ? (
        <div className="p-5 md:p-6">
          <div className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-border/50 bg-muted/30 px-4 py-10 text-center">
            <span className="flex size-11 items-center justify-center rounded-full bg-primary/10 text-primary">
              <ReceiptText className="size-5" />
            </span>
            <p className="mt-3 text-sm font-medium text-foreground">Nenhuma comanda aberta no momento</p>
          </div>
        </div>
      ) : (
        <>
          <div className="space-y-3 p-5 md:hidden">
            {data.open_commands.map((command) => (
              <MobileCommandCard key={command.id} command={command} onCloseCommand={setSelectedCommandId} />
            ))}
          </div>

          <div className="hidden overflow-hidden md:block">
            <div className="grid grid-cols-[0.7fr_1.6fr_0.7fr_1fr_0.8fr_1fr] gap-4 border-b border-border/60 px-6 py-3 text-xs font-semibold text-muted-foreground">
              <span>Hora</span>
              <span>Cliente</span>
              <span>Itens</span>
              <span>Status</span>
              <span className="text-right">Valor</span>
              <span className="text-right">Ação</span>
            </div>
            <ul className="divide-y divide-border/60">
              {data.open_commands.map((command) => (
                <li key={command.id} className="grid grid-cols-[0.7fr_1.6fr_0.7fr_1fr_0.8fr_1fr] items-center gap-4 px-6 py-4">
                  <span className="text-sm text-muted-foreground">{formatTime(command.open_time)}</span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-foreground">
                      {command.customer?.name ?? "Cliente não identificado"}
                    </p>
                    {command.customer?.phone && <p className="truncate text-xs text-muted-foreground">{command.customer.phone}</p>}
                  </div>
                  <span className="text-sm text-muted-foreground">{command.items_count}</span>
                  <span className="w-fit rounded-full border border-primary/20 bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary">
                    {statusLabel(command.status)}
                  </span>
                  <span className="text-right text-sm font-semibold tabular-nums text-foreground">{formatCurrency(command.total_amount)}</span>
                  <div className="flex justify-end">
                    <Button
                      type="button"
                      size="sm"
                      className="min-h-[44px] rounded-full"
                      onClick={() => setSelectedCommandId(command.id)}
                    >
                      Fechar comanda
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </>
      )}

      <FecharComandaCaixaDialog
        commandId={selectedCommandId}
        open={modalOpen}
        onOpenChange={(open) => {
          if (!open) setSelectedCommandId(null);
        }}
        onClosed={onCommandClosed}
      />
    </section>
  );
}
