import Link from "next/link";

import type { MobilePeriod } from "@/features/mobile/server/earnings";

type PeriodFilterProps = {
  period: MobilePeriod;
  start: string | null;
  end: string | null;
};

const PERIODS: Array<{ value: Exclude<MobilePeriod, "custom">; label: string }> = [
  { value: "today", label: "Hoje" },
  { value: "week", label: "Semana" },
  { value: "month", label: "Mês" },
];

export function PeriodFilter({ period, start, end }: PeriodFilterProps) {
  return (
    <section className="space-y-3 rounded-2xl border border-[#E7E1DC] bg-white p-3">
      <div className="grid grid-cols-3 gap-2">
        {PERIODS.map((item) => {
          const selected = period === item.value;

          return (
            <Link
              key={item.value}
              href={`/mobile/ganhos?period=${item.value}`}
              aria-current={selected ? "page" : undefined}
              className={`flex min-h-11 items-center justify-center rounded-xl px-2 text-center text-sm font-semibold transition-colors ${
                selected ? "bg-[#6F2D5C] text-white" : "bg-[#F8F3F6] text-[#667085]"
              }`}
            >
              {item.label}
            </Link>
          );
        })}
      </div>

      <form action="/mobile/ganhos" className="space-y-3">
        <input type="hidden" name="period" value="custom" />

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="min-w-0 space-y-1 text-sm font-medium text-[#1F2937]">
            <span>Início</span>
            <input
              type="date"
              name="start"
              defaultValue={start ?? ""}
              required
              className={`min-h-11 w-full min-w-0 rounded-xl border px-3 text-sm text-[#1F2937] outline-none focus:border-[#6F2D5C] focus:ring-2 focus:ring-[#6F2D5C]/20 ${
                period === "custom" ? "border-[#6F2D5C] bg-[#F8F3F6]" : "border-[#E7E1DC] bg-white"
              }`}
            />
          </label>

          <label className="min-w-0 space-y-1 text-sm font-medium text-[#1F2937]">
            <span>Fim</span>
            <input
              type="date"
              name="end"
              defaultValue={end ?? ""}
              required
              className={`min-h-11 w-full min-w-0 rounded-xl border px-3 text-sm text-[#1F2937] outline-none focus:border-[#6F2D5C] focus:ring-2 focus:ring-[#6F2D5C]/20 ${
                period === "custom" ? "border-[#6F2D5C] bg-[#F8F3F6]" : "border-[#E7E1DC] bg-white"
              }`}
            />
          </label>
        </div>

        <button
          type="submit"
          className={`flex min-h-11 w-full items-center justify-center rounded-xl px-4 text-sm font-semibold transition-colors ${
            period === "custom" ? "bg-[#6F2D5C] text-white" : "bg-[#1F2937] text-white"
          }`}
        >
          Aplicar período
        </button>
      </form>
    </section>
  );
}
