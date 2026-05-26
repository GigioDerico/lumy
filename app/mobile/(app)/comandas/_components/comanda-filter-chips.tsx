"use client";

export type StatusFilter = "em_aberto" | "em_atendimento" | "finalizada";

const CHIPS: Array<{ label: string; value: StatusFilter }> = [
  { label: "Abertas", value: "em_aberto" },
  { label: "Em atendimento", value: "em_atendimento" },
  { label: "Finalizadas", value: "finalizada" },
];

export function ComandaFilterChips({
  activeFilters,
  onChange,
}: {
  activeFilters: StatusFilter[];
  onChange: (filters: StatusFilter[]) => void;
}) {
  function toggle(value: StatusFilter) {
    if (activeFilters.includes(value)) {
      onChange(activeFilters.filter((f) => f !== value));
    } else {
      onChange([...activeFilters, value]);
    }
  }

  return (
    <div className="flex gap-2 overflow-x-auto pb-1">
      {CHIPS.map((chip) => {
        const isActive = activeFilters.includes(chip.value);
        return (
          <button
            key={chip.value}
            type="button"
            onClick={() => toggle(chip.value)}
            className={`min-h-11 flex-none rounded-full border px-4 py-2 text-sm font-medium transition-colors ${
              isActive
                ? "border-[#6F2D5C] bg-[#6F2D5C] text-white"
                : "border-[#E7E1DC] bg-white text-[#667085]"
            }`}
          >
            {chip.label}
          </button>
        );
      })}
    </div>
  );
}
