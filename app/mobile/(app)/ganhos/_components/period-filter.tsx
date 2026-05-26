"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useState } from "react";

import type { MobilePeriod } from "@/features/mobile/server/earnings";

type PeriodFilterProps = {
  period: MobilePeriod;
  start: string | null;
  end: string | null;
};

const PRESET_PERIODS: Array<{ value: Exclude<MobilePeriod, "custom">; label: string }> = [
  { value: "today", label: "Hoje" },
  { value: "week", label: "Semana" },
  { value: "month", label: "Mês" },
];

export function PeriodFilter({ period, start, end }: PeriodFilterProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [showCustom, setShowCustom] = useState(period === "custom");

  const selectPeriod = useCallback(
    (value: MobilePeriod) => {
      if (value === "custom") {
        setShowCustom(true);
        return;
      }
      setShowCustom(false);
      router.push(`/mobile/ganhos?period=${value}`);
    },
    [router],
  );

  const isSelected = showCustom ? "custom" : period;

  return (
    <section className="space-y-3 rounded-2xl border border-[#E7E1DC] bg-white p-3">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {PRESET_PERIODS.map((item) => {
          const selected = isSelected === item.value;

          return (
            <button
              key={item.value}
              type="button"
              onClick={() => selectPeriod(item.value)}
              className={`flex min-h-11 items-center justify-center rounded-xl px-2 text-center text-sm font-semibold transition-colors ${
                selected ? "bg-[#6F2D5C] text-white" : "bg-[#F8F3F6] text-[#667085]"
              }`}
            >
              {item.label}
            </button>
          );
        })}

        <button
          type="button"
          onClick={() => selectPeriod("custom")}
          className={`flex min-h-11 items-center justify-center rounded-xl px-2 text-center text-sm font-semibold transition-colors ${
            isSelected === "custom" ? "bg-[#6F2D5C] text-white" : "bg-[#F8F3F6] text-[#667085]"
          }`}
        >
          Personalizado
        </button>
      </div>

      {showCustom && (
        <form action="/mobile/ganhos" className="space-y-3">
          <input type="hidden" name="period" value="custom" />

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="min-w-0 space-y-1">
              <span className="text-xs text-[#667085]">Início</span>
              <input
                type="date"
                name="start"
                defaultValue={start ?? ""}
                required
                className="min-h-11 w-full min-w-0 rounded-xl border border-[#E7E1DC] bg-white px-3 text-sm text-[#1F2937] outline-none focus:border-[#6F2D5C] focus:ring-2 focus:ring-[#6F2D5C]/20"
              />
            </label>

            <label className="min-w-0 space-y-1">
              <span className="text-xs text-[#667085]">Fim</span>
              <input
                type="date"
                name="end"
                defaultValue={end ?? ""}
                required
                className="min-h-11 w-full min-w-0 rounded-xl border border-[#E7E1DC] bg-white px-3 text-sm text-[#1F2937] outline-none focus:border-[#6F2D5C] focus:ring-2 focus:ring-[#6F2D5C]/20"
              />
            </label>
          </div>

          <button
            type="submit"
            className="flex min-h-11 w-full items-center justify-center rounded-xl bg-[#6F2D5C] px-4 text-sm font-semibold text-white transition-colors"
          >
            Aplicar período
          </button>
        </form>
      )}
    </section>
  );
}
