"use client";
import { CreditCard } from "lucide-react";
import type { DistribuicaoItem } from "../types";

function formatCurrency(centavos: number) {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(centavos / 100);
}

export function DistribuicaoFormaPagamento({ distribuicao }: { distribuicao: DistribuicaoItem[] }) {
  if (distribuicao.length === 0) {
    return <div className="flex flex-col items-center justify-center py-8 text-muted-foreground"><CreditCard className="mb-2 size-8 opacity-40" /><p className="text-sm">Nenhum pagamento aprovado neste mês</p></div>;
  }
  const totalGeral = distribuicao.reduce((acc, d) => acc + d.total, 0);
  return (
    <div className="space-y-4">
      {distribuicao.map((item) => {
        const percent = totalGeral > 0 ? Math.round((item.total / totalGeral) * 100) : 0;
        return (
          <div key={item.method} className="space-y-1.5">
            <div className="flex items-center justify-between text-sm">
              <div className="flex items-center gap-2">
                <CreditCard className="size-3.5 text-muted-foreground" />
                <span className="font-medium text-foreground">{item.method}</span>
                <span className="text-xs text-muted-foreground">({item.count}×)</span>
              </div>
              <div className="flex items-center gap-4">
                <span className="text-muted-foreground">{percent}%</span>
                <span className="font-semibold text-foreground">{formatCurrency(item.total)}</span>
              </div>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
              <div className="h-full rounded-full bg-primary transition-all duration-500" style={{ width: `${percent}%` }} />
            </div>
          </div>
        );
      })}
    </div>
  );
}
