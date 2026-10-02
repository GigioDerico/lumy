"use client";
import type { PublicService } from "@/features/booking/types";

export function StepService({
  services,
  selected,
  onSelect,
  onBack,
  onNext,
}: {
  services: PublicService[];
  selected: number | null;
  onSelect: (id: number) => void;
  onBack: () => void;
  onNext: () => void;
}) {
  return (
    <div className="flex flex-col gap-5">
      <div>
        <div className="text-xl font-bold">Qual serviço deseja?</div>
        <div className="mt-1 text-sm text-muted-foreground">Escolha um dos serviços disponíveis</div>
      </div>
      <div className="flex flex-col gap-2.5">
        {services.map((s) => {
          const price = s.promotional_price ?? s.price;
          const isSel = selected === s.public_id;
          return (
            <button
              key={s.public_id}
              onClick={() => onSelect(s.public_id)}
              className={`rounded-2xl border-[1.5px] bg-card p-3.5 text-left transition ${
                isSel ? "border-primary bg-highlight ring-2 ring-primary/10" : "border-border"
              }`}
            >
              <div className="flex justify-between gap-2">
                <span className="text-sm font-semibold">{s.name}</span>
                <span className="whitespace-nowrap text-sm font-bold text-primary">
                  R$ {price.toFixed(0)}
                </span>
              </div>
              {s.description && <p className="mt-1.5 text-xs text-muted-foreground">{s.description}</p>}
              <div className="mt-1.5 flex gap-3 text-xs text-muted-foreground">
                {s.category && <span>{s.category}</span>}
                <span>{s.duration_minutes} min</span>
              </div>
            </button>
          );
        })}
      </div>
      <div className="flex gap-2.5 mt-2">
        <button onClick={onBack} className="min-h-[44px] flex-1 rounded-full border-[1.5px] border-primary font-semibold text-primary">
          Voltar
        </button>
        <button disabled={!selected} onClick={onNext} className="min-h-[44px] flex-1 rounded-full bg-primary font-semibold text-primary-foreground disabled:opacity-40">
          Próximo
        </button>
      </div>
    </div>
  );
}
