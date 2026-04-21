"use client";

import { CircleDollarSign, ClipboardList, Clock, ShoppingBag } from "lucide-react";

import { Skeleton } from "@/components/ui/skeleton";

import { useOpenCommands } from "../hooks/use-open-commands";
import type { OpenCommand } from "../types";

function formatTime(isoString: string): string {
  return new Date(isoString).toLocaleTimeString("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "America/Sao_Paulo",
  });
}

function formatCurrency(value: number): string {
  return value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function CommandRow({ command }: { command: OpenCommand }) {
  return (
    <li className="flex flex-wrap items-center gap-4 px-6 py-4 hover:bg-muted/50">
      <p className="inline-flex min-w-[72px] items-center gap-2 text-sm font-semibold text-primary">
        <Clock className="size-4" />
        {formatTime(command.open_time)}
      </p>
      <div className="min-w-[160px]">
        <p className="text-sm font-semibold">
          {command.customer?.name ?? "Cliente não identificado"}
        </p>
        {command.customer?.phone && (
          <p className="text-xs text-muted-foreground">{command.customer.phone}</p>
        )}
      </div>
      <p className="inline-flex items-center gap-2 text-sm font-semibold tabular-nums">
        <CircleDollarSign className="size-4 text-muted-foreground" />
        {formatCurrency(command.total_amount)}
      </p>
      <p className="inline-flex items-center gap-2 text-xs text-muted-foreground">
        <ShoppingBag className="size-4 text-muted-foreground" />
        {command.items_count} {command.items_count === 1 ? "item" : "itens"}
      </p>
      <span className="rounded-full bg-amber-500/10 px-2 py-0.5 text-xs font-semibold text-amber-600">
        Em aberto
      </span>
    </li>
  );
}

export function OpenCommandsList() {
  const { data, isLoading, isError, refetch } = useOpenCommands();

  return (
    <div className="rounded-2xl border border-border/60 bg-card shadow-sm">
      <div className="flex items-center justify-between border-b border-border/60 px-6 py-5">
        <h2 className="text-lg font-semibold">Comandas abertas</h2>
        {data && (
          <span className="rounded-full bg-amber-500/10 px-3 py-1 text-xs font-semibold text-amber-600">
            {data.count} {data.count === 1 ? "aberta" : "abertas"}
          </span>
        )}
      </div>

      {isLoading ? (
        <ul className="divide-y divide-border/60 px-6">
          {[0, 1, 2].map((i) => (
            <li key={i} className="py-4">
              <Skeleton className="h-16 rounded-xl" />
            </li>
          ))}
        </ul>
      ) : isError ? (
        <div className="px-6 py-8 text-center">
          <p className="text-sm text-destructive">Erro ao carregar comandas.</p>
          <button
            type="button"
            onClick={() => void refetch()}
            className="mt-2 text-xs text-primary underline"
          >
            Tentar novamente
          </button>
        </div>
      ) : !data || data.open_commands.length === 0 ? (
        <div className="mx-6 my-6 flex flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed border-border/50 bg-muted/20 py-10 text-muted-foreground">
          <span className="flex size-10 items-center justify-center rounded-full bg-muted">
            <ClipboardList className="size-5" />
          </span>
          <p className="text-sm">Nenhuma comanda aberta no momento</p>
        </div>
      ) : (
        <ul className="divide-y divide-border/60">
          {data.open_commands.map((command) => (
            <CommandRow key={command.id} command={command} />
          ))}
        </ul>
      )}
    </div>
  );
}
