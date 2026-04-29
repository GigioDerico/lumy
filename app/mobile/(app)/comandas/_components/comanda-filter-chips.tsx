"use client";

type Filter = "todas" | "em_atendimento" | "em_aberto";

const CHIPS: Array<{ label: string; value: Filter }> = [
  { label: "Todas", value: "todas" },
  { label: "Em atendimento", value: "em_atendimento" },
  { label: "Aguardando", value: "em_aberto" },
];

export function ComandaFilterChips({
  active,
  onChange,
}: {
  active: Filter;
  onChange: (value: Filter) => void;
}) {
  return (
    <div className="flex gap-2 overflow-x-auto pb-1">
      {CHIPS.map((chip) => (
        <button
          key={chip.value}
          type="button"
          onClick={() => onChange(chip.value)}
          className={`min-h-11 flex-none rounded-full border px-4 py-2 text-sm font-medium transition-colors ${
            active === chip.value
              ? "border-[#6F2D5C] bg-[#6F2D5C] text-white"
              : "border-[#E7E1DC] bg-white text-[#667085]"
          }`}
        >
          {chip.label}
        </button>
      ))}
    </div>
  );
}
