// features/fluxo-caixa/components/movimentacoes-table.tsx
"use client";

import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

import { useMovimentacoes } from "../hooks/use-movimentacoes";
import type { Movimentacao, MovimentacoesParams, TipoMovimentacao } from "../types";
import { TODAS_CATEGORIAS } from "../types";

const PAGE_SIZE = 20;

function formatCurrency(centavos: number) {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(centavos / 100);
}

function formatDate(isoDate: string) {
  return new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "short", year: "numeric" }).format(new Date(isoDate));
}

const CATEGORIA_COLOR: Record<string, string> = {
  Receita:       "bg-emerald-50 text-emerald-700",
  "Despesa Fixa": "bg-gray-100 text-gray-700",
  Estoque:       "bg-amber-50 text-amber-700",
  Marketing:     "bg-violet-50 text-violet-700",
  "Manutenção":  "bg-orange-50 text-orange-700",
  Serviços:      "bg-sky-50 text-sky-700",
};

function MovRowDesktop({ mov }: { mov: Movimentacao }) {
  const isEntrada = mov.tipo === "entrada";
  const catColor  = CATEGORIA_COLOR[mov.categoria] ?? "bg-gray-100 text-gray-700";

  return (
    <tr className="border-b border-border last:border-0">
      <td className="py-3 pr-4 text-sm text-muted-foreground whitespace-nowrap">{formatDate(mov.date)}</td>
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

function MovRowMobile({ mov }: { mov: Movimentacao }) {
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

interface MovimentacoesTableProps {
  start: string;
  end:   string;
}

export function MovimentacoesTable({ start, end }: MovimentacoesTableProps) {
  const [tipo,      setTipo]      = useState<TipoMovimentacao | undefined>(undefined);
  const [categoria, setCategoria] = useState<string | undefined>(undefined);
  const [page,      setPage]      = useState(1);

  const params: MovimentacoesParams = {
    start,
    end,
    tipo,
    categoria,
    page,
    pageSize: PAGE_SIZE,
  };

  const { data, isLoading } = useMovimentacoes(params);

  const movimentacoes = data?.data ?? [];
  const total         = data?.total ?? 0;
  const totalPages    = Math.max(1, Math.ceil(total / PAGE_SIZE));

  function handleTipoChange(next: TipoMovimentacao | undefined) {
    setTipo(next);
    setCategoria(undefined);
    setPage(1);
  }

  function handleCategoriaChange(next: string) {
    setCategoria(next === "todas" ? undefined : next);
    setPage(1);
  }

  return (
    <div className="space-y-4">
      {/* Filtros */}
      <div className="flex flex-wrap items-center gap-3">
        {/* Toggle tipo */}
        <div className="flex overflow-hidden rounded-lg border border-border text-sm">
          {(
            [
              { label: "Todos",    value: undefined },
              { label: "Entradas", value: "entrada" as TipoMovimentacao },
              { label: "Saídas",   value: "saida"   as TipoMovimentacao },
            ] as const
          ).map((opt) => (
            <button
              key={String(opt.value)}
              type="button"
              onClick={() => handleTipoChange(opt.value)}
              className={`min-h-[44px] px-3 py-1.5 transition-colors ${
                tipo === opt.value
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:bg-muted"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        {/* Dropdown categoria */}
        <select
          value={categoria ?? "todas"}
          onChange={(e) => handleCategoriaChange(e.target.value)}
          className="min-h-[44px] rounded-lg border border-border bg-card px-3 py-1.5 text-sm text-foreground"
        >
          <option value="todas">Todas as categorias</option>
          {TODAS_CATEGORIAS.map((cat) => (
            <option key={cat} value={cat}>{cat}</option>
          ))}
        </select>
      </div>

      {/* Totalizador */}
      {data && (
        <div className="flex flex-wrap gap-4 rounded-xl border border-border bg-card px-5 py-3 text-sm">
          <span className="text-muted-foreground">
            <span className="font-semibold text-emerald-600">{formatCurrency(data.entradas)}</span> entradas
          </span>
          <span className="text-muted-foreground">
            <span className="font-semibold text-red-600">{formatCurrency(data.saidas)}</span> saídas
          </span>
          <span className="text-muted-foreground">
            Saldo: <span className={`font-semibold ${data.saldo >= 0 ? "text-foreground" : "text-red-600"}`}>
              {formatCurrency(data.saldo)}
            </span>
          </span>
          <span className="ml-auto text-muted-foreground">{total} registros</span>
        </div>
      )}

      {/* Tabela */}
      <div className="rounded-xl border border-border bg-card p-5 shadow-sm">
        {isLoading && (
          <div className="space-y-3">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="h-10 animate-pulse rounded-lg bg-muted" />
            ))}
          </div>
        )}

        {!isLoading && movimentacoes.length === 0 && (
          <p className="text-sm text-muted-foreground">Nenhuma movimentação encontrada.</p>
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
                    <MovRowDesktop key={`desktop-${mov.id}`} mov={mov} />
                  ))}
                </tbody>
              </table>
            </div>
            {/* Mobile */}
            <ul className="md:hidden">
              {movimentacoes.map((mov) => (
                <MovRowMobile key={`mobile-${mov.id}`} mov={mov} />
              ))}
            </ul>
          </>
        )}
      </div>

      {/* Paginação */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between text-sm text-muted-foreground">
          <span>
            {(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, total)} de {total}
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page === 1}
              className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-border bg-card disabled:opacity-40"
            >
              <ChevronLeft className="size-4" />
            </button>
            <button
              type="button"
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page === totalPages}
              className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-border bg-card disabled:opacity-40"
            >
              <ChevronRight className="size-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
