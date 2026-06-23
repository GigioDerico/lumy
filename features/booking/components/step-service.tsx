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
        <div className="text-sm text-[#667085] mt-1">Escolha um dos serviços disponíveis</div>
      </div>
      <div className="flex flex-col gap-2.5">
        {services.map((s) => {
          const price = s.promotional_price ?? s.price;
          const isSel = selected === s.public_id;
          return (
            <button
              key={s.public_id}
              onClick={() => onSelect(s.public_id)}
              className={`text-left border-[1.5px] rounded-2xl p-3.5 bg-white transition ${
                isSel ? "border-[#6F2D5C] bg-[#F7EFF3] shadow-[0_0_0_3px_rgba(111,45,92,0.1)]" : "border-[#E7E1DC]"
              }`}
            >
              <div className="flex justify-between gap-2">
                <span className="text-sm font-semibold">{s.name}</span>
                <span className="text-sm font-bold text-[#6F2D5C] whitespace-nowrap">
                  R$ {price.toFixed(0)}
                </span>
              </div>
              {s.description && <p className="text-xs text-[#667085] mt-1.5">{s.description}</p>}
              <div className="flex gap-3 text-xs text-[#667085] mt-1.5">
                {s.category && <span>{s.category}</span>}
                <span>{s.duration_minutes} min</span>
              </div>
            </button>
          );
        })}
      </div>
      <div className="flex gap-2.5 mt-2">
        <button onClick={onBack} className="flex-1 min-h-[44px] rounded-full border-[1.5px] border-[#6F2D5C] text-[#6F2D5C] font-semibold">
          Voltar
        </button>
        <button disabled={!selected} onClick={onNext} className="flex-1 min-h-[44px] rounded-full bg-[#6F2D5C] text-white font-semibold disabled:opacity-40">
          Próximo
        </button>
      </div>
    </div>
  );
}
