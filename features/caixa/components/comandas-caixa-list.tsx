"use client";

import { useState } from "react";
import { CheckCircle, Clock, Lock, ReceiptText, Trash2 } from "lucide-react";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import type { OpenCommand, OpenCommandsResponse } from "@/features/commands";
import { useDeleteComanda } from "@/features/comandas/hooks/use-delete-comanda";

import { FecharComandaCaixaDialog } from "./fechar-comanda-caixa-dialog";

// Botão de excluir comanda com confirmação (admin/recepcionista, caixa aberto).
function ExcluirComandaButton({
  commandId,
  onDeleted,
  variant = "icon",
}: {
  commandId: string;
  onDeleted: () => void;
  variant?: "icon" | "full";
}) {
  const deleteComanda = useDeleteComanda();

  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        {variant === "full" ? (
          <Button
            type="button"
            variant="outline"
            disabled={deleteComanda.isPending}
            className="min-h-[44px] w-full rounded-full border-destructive/40 text-destructive hover:bg-destructive/10 hover:text-destructive"
          >
            <Trash2 className="size-4" />
            Excluir comanda
          </Button>
        ) : (
          <Button
            type="button"
            size="icon"
            variant="outline"
            disabled={deleteComanda.isPending}
            aria-label="Excluir comanda"
            className="size-11 shrink-0 rounded-full border-destructive/40 text-destructive hover:bg-destructive/10 hover:text-destructive"
          >
            <Trash2 className="size-4" />
          </Button>
        )}
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Excluir comanda?</AlertDialogTitle>
          <AlertDialogDescription>
            A comanda será removida do caixa. Esta ação pode ser revertida apenas pelo suporte.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancelar</AlertDialogCancel>
          <AlertDialogAction
            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            onClick={() => deleteComanda.mutate(commandId, { onSuccess: onDeleted })}
          >
            Excluir
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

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
  if (status === "finalizada") return "Finalizada";
  return status;
}

// ── Card mobile ──────────────────────────────────────────────────────────────

interface CommandCardProps {
  command: OpenCommand;
  onCloseCommand?: (id: string) => void;
  onDeleted?: () => void;
  isClosed: boolean;
}

function CommandCard({ command, onCloseCommand, onDeleted, isClosed }: CommandCardProps) {
  return (
    <article className={`rounded-2xl border border-border/60 bg-card p-4 shadow-sm ${isClosed ? "opacity-90" : ""}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-foreground">
            {command.customer?.name ?? "Cliente não identificado"}
          </p>
          {command.customer?.phone && (
            <p className="mt-0.5 text-xs text-muted-foreground">{command.customer.phone}</p>
          )}
        </div>
        <span className={`rounded-full border px-2.5 py-1 text-xs font-semibold ${
          isClosed
            ? "border-emerald-500/20 bg-emerald-500/10 text-emerald-700"
            : "border-primary/20 bg-primary/10 text-primary"
        }`}>
          {isClosed ? "Finalizada" : statusLabel(command.status)}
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
        <span className="text-lg font-semibold text-foreground">
          {formatCurrency(command.total_amount)}
        </span>
      </div>

      {!isClosed && onCloseCommand && (
        <div className="mt-4 flex flex-col gap-2">
          <Button
            type="button"
            className="min-h-[44px] w-full rounded-full"
            onClick={() => onCloseCommand(command.id)}
          >
            Fechar comanda
          </Button>
          {onDeleted && <ExcluirComandaButton commandId={command.id} onDeleted={onDeleted} variant="full" />}
        </div>
      )}
    </article>
  );
}

// ── Componente principal ─────────────────────────────────────────────────────

interface ComandasCaixaListProps {
  data: OpenCommandsResponse | undefined;
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
  onCommandClosed: () => void;
  isCashClosed: boolean;
}

export function ComandasCaixaList({
  data,
  isLoading,
  isError,
  onRetry,
  onCommandClosed,
  isCashClosed,
}: ComandasCaixaListProps) {
  const [selectedCommandId, setSelectedCommandId] = useState<string | null>(null);
  const modalOpen = Boolean(selectedCommandId);

  const commands = data?.open_commands ?? [];
  const count = data?.count ?? 0;

  const sectionTitle = isCashClosed ? "Comandas da sessão" : "Comandas abertas";
  const sectionSubtitle = isCashClosed
    ? "Comandas fechadas nesta sessão de caixa."
    : "Feche qualquer comanda ativa pelo caixa.";

  return (
    <section className="rounded-2xl border border-border/60 bg-card shadow-sm">
      <div className="flex flex-col gap-2 border-b border-border/60 px-5 py-4 sm:flex-row sm:items-center sm:justify-between md:px-6">
        <div>
          <div className="flex items-center gap-2">
            {isCashClosed && <Lock className="size-4 text-muted-foreground" />}
            <h2 className="text-base font-semibold text-foreground">{sectionTitle}</h2>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">{sectionSubtitle}</p>
        </div>
        <span className="w-fit rounded-full border border-primary/20 bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
          {count} {count === 1 ? (isCashClosed ? "comanda" : "aberta") : (isCashClosed ? "comandas" : "abertas")}
        </span>
      </div>

      {isLoading ? (
        <div className="space-y-3 p-5 md:p-6">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-24 rounded-2xl" />
          ))}
        </div>
      ) : isError ? (
        <div className="p-5 md:p-6">
          <div className="rounded-2xl border border-destructive/20 bg-card p-4">
            <p className="text-sm font-semibold text-destructive">Erro ao carregar comandas</p>
            <Button type="button" variant="outline" className="mt-3 min-h-[44px] rounded-full" onClick={onRetry}>
              Tentar novamente
            </Button>
          </div>
        </div>
      ) : commands.length === 0 ? (
        <div className="p-5 md:p-6">
          <div className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-border/50 bg-muted/30 px-4 py-10 text-center">
            <span className="flex size-11 items-center justify-center rounded-full bg-primary/10 text-primary">
              {isCashClosed ? <CheckCircle className="size-5" /> : <ReceiptText className="size-5" />}
            </span>
            <p className="mt-3 text-sm font-medium text-foreground">
              {isCashClosed ? "Nenhuma comanda fechada nesta sessão" : "Nenhuma comanda aberta no momento"}
            </p>
          </div>
        </div>
      ) : (
        <>
          {/* Mobile */}
          <div className="space-y-3 p-5 md:hidden">
            {commands.map((cmd) => (
              <CommandCard
                key={cmd.id}
                command={cmd}
                onCloseCommand={isCashClosed ? undefined : setSelectedCommandId}
                onDeleted={isCashClosed ? undefined : onCommandClosed}
                isClosed={isCashClosed}
              />
            ))}
          </div>
          {/* Desktop */}
          <div className="hidden overflow-hidden md:block">
            <div className={`grid gap-4 border-b border-border/60 px-6 py-3 text-xs font-semibold text-muted-foreground ${
              isCashClosed ? "grid-cols-[0.7fr_1.6fr_0.7fr_0.8fr_1fr]" : "grid-cols-[0.7fr_1.6fr_0.7fr_1fr_0.8fr_1fr]"
            }`}>
              <span>{isCashClosed ? "Fechada em" : "Hora"}</span>
              <span>Cliente</span>
              <span>Itens</span>
              {!isCashClosed && <span>Status</span>}
              <span className="text-right">Valor</span>
              <span className="text-right">{isCashClosed ? "Status" : "Ação"}</span>
            </div>
            <ul className="divide-y divide-border/60">
              {commands.map((cmd) => (
                <li
                  key={cmd.id}
                  className={`grid items-center gap-4 px-6 py-4 ${
                    isCashClosed ? "grid-cols-[0.7fr_1.6fr_0.7fr_0.8fr_1fr]" : "grid-cols-[0.7fr_1.6fr_0.7fr_1fr_0.8fr_1fr]"
                  }`}
                >
                  <span className="text-sm text-muted-foreground">{formatTime(cmd.open_time)}</span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-foreground">
                      {cmd.customer?.name ?? "Cliente não identificado"}
                    </p>
                    {cmd.customer?.phone && (
                      <p className="truncate text-xs text-muted-foreground">{cmd.customer.phone}</p>
                    )}
                  </div>
                  <span className="text-sm text-muted-foreground">{cmd.items_count}</span>
                  {!isCashClosed && (
                    <span className="w-fit rounded-full border border-primary/20 bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary">
                      {statusLabel(cmd.status)}
                    </span>
                  )}
                  <span className="text-right text-sm font-semibold tabular-nums text-foreground">
                    {formatCurrency(cmd.total_amount)}
                  </span>
                  <div className="flex items-center justify-end gap-2">
                    {isCashClosed ? (
                      <span className="rounded-full border border-emerald-500/20 bg-emerald-500/10 px-2.5 py-1 text-xs font-semibold text-emerald-700">
                        Finalizada
                      </span>
                    ) : (
                      <>
                        <Button
                          type="button"
                          size="sm"
                          className="min-h-[44px] rounded-full"
                          onClick={() => setSelectedCommandId(cmd.id)}
                        >
                          Fechar comanda
                        </Button>
                        <ExcluirComandaButton commandId={cmd.id} onDeleted={onCommandClosed} />
                      </>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </>
      )}

      {!isCashClosed && (
        <FecharComandaCaixaDialog
          commandId={selectedCommandId}
          open={modalOpen}
          onOpenChange={(open) => {
            if (!open) setSelectedCommandId(null);
          }}
          onClosed={onCommandClosed}
        />
      )}
    </section>
  );
}
