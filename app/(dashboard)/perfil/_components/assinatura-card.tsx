import { Button } from "@/components/ui/button";

type AssinaturaCardProps = {
  salonCreatedAt: string;
};

export function AssinaturaCard({ salonCreatedAt }: AssinaturaCardProps) {
  const dataFormatada = new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  }).format(new Date(salonCreatedAt));

  return (
    <div className="rounded-xl border border-border bg-card p-5 shadow-sm">
      <div className="mb-4">
        <h2 className="text-base font-semibold text-foreground">Assinatura</h2>
        <p className="text-sm text-muted-foreground">Informações do seu plano Lumy</p>
      </div>

      <div className="space-y-4">
        <div className="flex items-center justify-between rounded-lg bg-muted/50 px-4 py-3">
          <div>
            <p className="text-sm font-medium text-foreground">Plano atual</p>
            <p className="text-xs text-muted-foreground">Ativo desde {dataFormatada}</p>
          </div>
          <span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
            Starter
          </span>
        </div>

        <div className="flex items-center gap-3">
          <Button variant="outline" size="sm" asChild>
            <a href="mailto:suporte@lumy.com.br">Gerenciar assinatura</a>
          </Button>
          <span className="rounded-full border border-border px-2 py-0.5 text-xs text-muted-foreground">
            Em breve
          </span>
        </div>
      </div>
    </div>
  );
}
