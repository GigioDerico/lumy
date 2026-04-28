// features/fluxo-caixa/components/movimentacoes-recentes.tsx
"use client";

import Link from "next/link";

import { useMovimentacoes } from "../hooks/use-movimentacoes";
import type { Movimentacao, MovimentacoesParams } from "../types";

function formatCurrency(centavos: number) {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(centavos / 100);
}

function formatDate(isoDate: string) {
  return new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "short" }).format(new Date(isoDate));
}

const CATEGORIA_COLOR: Record<string, string> = {
  Receita:       "bg-emerald-50 text-emerald-700",
  "Despesa Fixa": "bg-gray-100 text-gray-700",
  Estoque:       "bg-amber-50 text-amber-700",
  Marketing:     "bg-violet-50 text-violet-700",
  "Manutenção":  "bg-orange-50 text-orange-700",
  Serviços:      "bg-sky-50 text-sky-700",
};

function MovimentacaoRowDesktop({ mov }: { mov: Movimentacao }) {
  const isEntrada = mov.tipo === "entrada";
  const catColor  = CATEGORIA_COLOR[mov.categoria] ?? "bg-gray-100 text-gray-700";

  return (
    <tr className="border-b border-border last:border-0">
      <td className="py-3 pr-4 text-sm text-muted-foreground whitespace-nowrap">
        {formatDate(mov.date)}
      </td>
      <td className="py-3 pr-4 text-sm font-medium text-foreground">{mov.descricao}</td>
      <td className="py-3 pr-4">
        <span className={`inline-block rounded-md px-2 py-0.5 text-xs font-medium ${catColor}`}>
          {mov.categoria}
        </span>
      </td>
      <td className="py-3 pr-4">
        <span className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-medium ${
          isEntrada ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700"
        }`}>
          {isEntrada ? "↗ Entrada" : "↙ Saída"}
        </span>
      </td>
      <td className={`py-3 text-right text-sm font-semibold ${isEntrada ? "text-emerald-600" : "text-red-600"}`}>
        {isEntrada ? "+" : "−"} {formatCurrency(mov.amount)}
      </td>
    </tr>
  );
}

function MovimentacaoRowMobile({ mov }: { mov: Movimentacao }) {
  const isEntrada = mov.tipo === "entrada";
  const catColor  = CATEGORIA_COLOR[mov.categoria] ?? "bg-gray-100 text-gray-700";

  return (
    <li className="flex items-center justify-between gap-3 border-b border-border py-3 last:border-0">
      <div className="min-w-0">
        <p className="truncate text-sm font-medium text-foreground">{mov.descricao}</p>
        <p className="mt-0.5 text-xs text-muted-foreground">
          {formatDate(mov.date)} ·{" "}
          <span className={`inline-block rounded px-1.5 py-0.5 ${catColor}`}>{mov.categoria}</span>
        </p>
      </div>
      <div className="shrink-0 text-right">
        <p className={`text-sm font-bold ${isEntrada ? "text-emerald-600" : "text-red-600"}`}>
          {isEntrada ? "+" : "−"} {formatCurrency(mov.amount)}
        </p>
        <span className={`inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 text-xs font-medium ${
          isEntrada ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700"
        }`}>
          {isEntrada ? "↗ Entrada" : "↙ Saída"}
        </span>
      </div>
    </li>
  );
}

interface MovimentacoesRecentesProps {
  params: Pick<MovimentacoesParams, "start" | "end">;
}

export function MovimentacoesRecentes({ params }: MovimentacoesRecentesProps) {
  const { data, isLoading } = useMovimentacoes({
    start:    params.start,
    end:      params.end,
    pageSize: 6,
  });

  const movimentacoes = data?.data ?? [];

  return (
    <div className="rounded-xl border border-border bg-card p-5 shadow-sm">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-base font-semibold text-foreground">Movimentações Recentes</h2>
        <Link
          href="/fluxo-caixa/movimentacoes"
          className="text-sm font-medium text-primary hover:underline"
        >
          Ver todas
        </Link>
      </div>

      {isLoading && (
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-10 animate-pulse rounded-lg bg-muted" />
          ))}
        </div>
      )}

      {!isLoading && movimentacoes.length === 0 && (
        <p className="text-sm text-muted-foreground">Nenhuma movimentação no período.</p>
      )}

      {!isLoading && movimentacoes.length > 0 && (
        <>
          {/* Desktop */}
          <div className="hidden md:block">
            <table className="w-full">
              <thead>
                <tr className="border-b border-border text-left text-xs font-medium text-muted-foreground">
                  <th className="pb-2 pr-4">Data</th>
                  <th className="pb-2 pr-4">Descrição</th>
                  <th className="pb-2 pr-4">Categoria</th>
                  <th className="pb-2 pr-4">Tipo</th>
                  <th className="pb-2 text-right">Valor</th>
                </tr>
              </thead>
              <tbody>
                {movimentacoes.map((mov) => (
                  <MovimentacaoRowDesktop key={`desktop-${mov.id}`} mov={mov} />
                ))}
              </tbody>
            </table>
          </div>
          {/* Mobile */}
          <ul className="md:hidden">
            {movimentacoes.map((mov) => (
              <MovimentacaoRowMobile key={`mobile-${mov.id}`} mov={mov} />
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
