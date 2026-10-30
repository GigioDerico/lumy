"use client";
import { useMemo, useState } from "react";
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
  onSelect: (id: number | null) => void;
  onBack: () => void;
  onNext: () => void;
}) {
  const [category, setCategory] = useState("");
  const categories = useMemo(
    () =>
      Array.from(
        new Set(
          services
            .map((service) => service.category?.trim())
            .filter((value): value is string => Boolean(value)),
        ),
      ).sort((a, b) => a.localeCompare(b, "pt-BR")),
    [services],
  );
  const visibleServices = useMemo(
    () =>
      category
        ? category === "__uncategorized__"
          ? services.filter((service) => !service.category?.trim())
          : services.filter((service) => service.category?.trim() === category)
        : services,
    [category, services],
  );
  const hasUncategorizedServices = services.some((service) => !service.category?.trim());

  return (
    <div className="flex flex-col gap-5">
      <div>
        <div className="text-xl font-bold">Qual serviço deseja?</div>
        <div className="mt-1 text-sm text-muted-foreground">Escolha um dos serviços disponíveis</div>
      </div>
      {(categories.length > 1 || hasUncategorizedServices) && (
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-semibold">Categoria</span>
          <select
            value={category}
            onChange={(event) => {
              setCategory(event.target.value);
              onSelect(null);
            }}
            className="min-h-[44px] w-full rounded-xl border border-border bg-card px-3 text-sm text-foreground"
          >
            <option value="">Todas as categorias</option>
            {categories.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
            {hasUncategorizedServices && (
              <option value="__uncategorized__">Sem categoria</option>
            )}
          </select>
        </label>
      )}
      <div className="flex flex-col gap-2.5">
        {visibleServices.map((s) => {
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
        {visibleServices.length === 0 && (
          <div className="rounded-2xl border border-border bg-card p-5 text-center text-sm text-muted-foreground">
            Nenhum serviço nesta categoria.
          </div>
        )}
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
