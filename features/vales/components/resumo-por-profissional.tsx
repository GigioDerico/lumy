"use client";

import type { ResumoColaborador } from "../types";

function formatCurrency(centavos: number) {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: 2,
  }).format(centavos / 100);
}

function Initials({ name }: { name: string }) {
  const parts = name.trim().split(" ");
  const initials = parts.length >= 2
    ? parts[0][0] + parts[parts.length - 1][0]
    : parts[0].slice(0, 2);
  return (
    <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-semibold text-primary">
      {initials.toUpperCase()}
    </span>
  );
}

interface ResumoPorProfissionalProps {
  resumo: ResumoColaborador[];
}

export function ResumoPorProfissional({ resumo }: ResumoPorProfissionalProps) {
  if (resumo.length === 0) {
    return (
      <p className="py-6 text-center text-sm text-muted-foreground">
        Nenhum vale registrado
      </p>
    );
  }

  return (
    <div className="divide-y divide-border">
      {resumo.map((r) => (
        <div key={r.employeePublicId} className="flex items-center justify-between gap-4 py-4">
          <div className="flex items-center gap-3">
            <Initials name={r.employeeName} />
            <div>
              <p className="font-medium text-foreground">{r.employeeName}</p>
              <p className="text-xs text-muted-foreground">
                {r.emAberto > 0 ? "1 vale ativo" : "0 vales ativos"}
              </p>
            </div>
          </div>
          <div className="flex gap-6 text-right text-sm">
            <div>
              <p className="text-xs text-muted-foreground">Em aberto</p>
              <p className="font-semibold text-amber-600">{formatCurrency(r.emAberto)}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Quitado</p>
              <p className="font-semibold text-emerald-600">{formatCurrency(r.quitado)}</p>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
