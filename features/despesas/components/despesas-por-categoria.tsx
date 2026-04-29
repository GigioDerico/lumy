"use client";

import { Tag } from "lucide-react";

import type { DespesaCategoria } from "../types";

function formatCurrency(centavos: number) {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(centavos / 100);
}

interface DespesasPorCategoriaProps {
  categories: DespesaCategoria[];
}

export function DespesasPorCategoria({ categories }: DespesasPorCategoriaProps) {
  if (categories.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-8 text-muted-foreground">
        <Tag className="mb-2 size-8 opacity-40" />
        <p className="text-sm">Nenhuma despesa registrada neste mês</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {categories.map((cat) => (
        <div key={cat.category} className="space-y-1.5">
          <div className="flex items-center justify-between text-sm">
            <div className="flex items-center gap-2">
              <Tag className="size-3.5 text-muted-foreground" />
              <span className="font-medium text-foreground">{cat.category}</span>
            </div>
            <div className="flex items-center gap-4">
              <span className="text-muted-foreground">{cat.percent}%</span>
              <span className="font-semibold text-foreground">{formatCurrency(cat.amount)}</span>
            </div>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
            <div
              className="h-full rounded-full bg-red-500 transition-all duration-500"
              style={{ width: `${cat.percent}%` }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}
