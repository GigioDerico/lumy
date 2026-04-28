// features/fluxo-caixa/components/resumo-table.tsx
"use client";

import type { ResumoItem } from "../types";

function formatCurrency(centavos: number) {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(centavos / 100);
}

interface ResumoTableProps {
  resumo:    ResumoItem[];
  isLoading?: boolean;
}

export function ResumoTable({ resumo, isLoading }: ResumoTableProps) {
  if (isLoading) {
    return (
      <div className="space-y-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="h-10 animate-pulse rounded-lg bg-muted" />
        ))}
      </div>
    );
  }

  if (resumo.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">Nenhum dado para o período.</p>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-border text-left text-xs font-medium text-muted-foreground">
            <th className="pb-2 pr-4">Período</th>
            <th className="pb-2 pr-4 text-right text-emerald-600">Entradas</th>
            <th className="pb-2 pr-4 text-right text-red-600">Saídas</th>
            <th className="pb-2 text-right">Saldo</th>
          </tr>
        </thead>
        <tbody>
          {resumo.map((item) => (
            <tr key={item.key} className="border-b border-border last:border-0">
              <td className="py-3 pr-4 font-medium text-foreground">{item.label}</td>
              <td className="py-3 pr-4 text-right font-semibold text-emerald-600">
                {formatCurrency(item.entradas)}
              </td>
              <td className="py-3 pr-4 text-right font-semibold text-red-600">
                {formatCurrency(item.saidas)}
              </td>
              <td className={`py-3 text-right font-semibold ${item.saldo >= 0 ? "text-foreground" : "text-red-600"}`}>
                {formatCurrency(item.saldo)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
