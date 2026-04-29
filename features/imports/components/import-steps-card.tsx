import { CheckCircle2 } from "lucide-react";

const steps = ["Baixe o modelo", "Preencha os dados", "Envie o arquivo", "Revise a previa", "Confirme a importacao"];

export function ImportStepsCard() {
  return (
    <aside className="rounded-2xl border border-border bg-card p-4 shadow-sm md:p-6">
      <h2 className="text-lg font-semibold tracking-tight">Como funciona</h2>
      <ol className="mt-4 grid gap-3">
        {steps.map((step, index) => (
          <li key={step} className="flex items-center gap-3 text-sm">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
              {index + 1}
            </span>
            <span>{step}</span>
          </li>
        ))}
      </ol>
      <div className="mt-5 flex items-start gap-2 rounded-2xl bg-muted p-3 text-sm text-muted-foreground">
        <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600" />
        <p>Todos os registros serao vinculados automaticamente ao seu salao.</p>
      </div>
    </aside>
  );
}
