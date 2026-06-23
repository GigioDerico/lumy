"use client";
import { useMemo } from "react";
import type { PublicProfessional, PublicSlot } from "@/features/booking/types";
import { usePublicAvailability } from "@/features/booking/hooks/use-public-availability";
import type { BookingState } from "@/app/agendar/[salonId]/booking-wizard";

function next7Days(): { iso: string; name: string; num: number }[] {
  const names = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() + i);
    return { iso: d.toISOString().slice(0, 10), name: names[d.getDay()], num: d.getDate() };
  });
}

export function StepProfessionalDatetime({
  salonId,
  professionals,
  state,
  patch,
  onBack,
  onNext,
}: {
  salonId: string;
  professionals: PublicProfessional[];
  state: BookingState;
  patch: (p: Partial<BookingState>) => void;
  onBack: () => void;
  onNext: () => void;
}) {
  const days = useMemo(() => next7Days(), []);
  const { data: slots = [], isFetching } = usePublicAvailability({
    salonId,
    serviceId: state.serviceId,
    employeeId: state.employeeId,
    date: state.date,
  });

  // dedupe por horário (modo sem preferência)
  const uniqueSlots = useMemo(() => {
    const map = new Map<string, PublicSlot>();
    for (const s of slots) {
      const key = new Date(s.start_time).toISOString();
      if (!map.has(key)) map.set(key, s);
    }
    return Array.from(map.values()).sort((a, b) => a.start_time.localeCompare(b.start_time));
  }, [slots]);

  const proSelected = (id: number | null) => state.employeeId === id;

  return (
    <div className="flex flex-col gap-5">
      <div>
        <div className="text-xl font-bold">Profissional e horário</div>
        <div className="text-sm text-[#667085] mt-1">Escolha quem atende e quando</div>
      </div>

      <div>
        <div className="text-[13px] font-semibold mb-2.5">Profissional</div>
        <div className="flex flex-col gap-2.5">
          <ProCard
            label="Sem preferência" sub="Qualquer profissional disponível"
            selected={proSelected(null)}
            onClick={() => patch({ employeeId: null, startTime: null })}
          />
          {professionals.map((p) => (
            <ProCard
              key={p.public_id} label={p.name} sub="Profissional"
              selected={proSelected(p.public_id)}
              onClick={() => patch({ employeeId: p.public_id, startTime: null })}
            />
          ))}
        </div>
      </div>

      <div>
        <div className="text-[13px] font-semibold mb-2.5">Data</div>
        <div className="flex gap-1.5 overflow-x-auto pb-2">
          {days.map((d) => {
            const sel = state.date === d.iso;
            return (
              <button
                key={d.iso}
                onClick={() => patch({ date: d.iso, startTime: null })}
                className={`flex flex-col items-center gap-1 min-w-[52px] p-2 rounded-xl border-[1.5px] ${
                  sel ? "border-[#6F2D5C] bg-[#6F2D5C] text-white" : "border-[#E7E1DC] bg-white"
                }`}
              >
                <span className={`text-[10px] uppercase ${sel ? "text-white/70" : "text-[#667085]"}`}>{d.name}</span>
                <span className="text-base font-bold">{d.num}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <div className="text-[13px] font-semibold mb-2.5">Horário</div>
        {isFetching && <p className="text-xs text-[#667085]">Carregando horários...</p>}
        {!isFetching && state.date && uniqueSlots.length === 0 && (
          <p className="text-xs text-[#667085]">Sem horários para este dia.</p>
        )}
        <div className="grid grid-cols-[repeat(auto-fill,minmax(70px,1fr))] gap-2">
          {uniqueSlots.map((s) => {
            const sel = state.startTime === s.start_time;
            const label = new Date(s.start_time).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
            return (
              <button
                key={s.start_time}
                onClick={() => patch({ startTime: s.start_time, employeeId: state.employeeId ?? s.employee_public_id })}
                className={`min-h-[44px] rounded-[10px] border-[1.5px] text-[13px] font-medium ${
                  sel ? "bg-[#6F2D5C] text-white border-[#6F2D5C]" : "bg-white border-[#E7E1DC]"
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex gap-2.5 mt-2">
        <button onClick={onBack} className="flex-1 min-h-[44px] rounded-full border-[1.5px] border-[#6F2D5C] text-[#6F2D5C] font-semibold">Voltar</button>
        <button disabled={!state.startTime} onClick={onNext} className="flex-1 min-h-[44px] rounded-full bg-[#6F2D5C] text-white font-semibold disabled:opacity-40">Próximo</button>
      </div>
    </div>
  );
}

function ProCard({ label, sub, selected, onClick }: { label: string; sub: string; selected: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className={`flex items-center gap-3 text-left border-[1.5px] rounded-2xl p-3.5 bg-white ${
        selected ? "border-[#6F2D5C] bg-[#F7EFF3] shadow-[0_0_0_3px_rgba(111,45,92,0.1)]" : "border-[#E7E1DC]"
      }`}
    >
      <div className="w-12 h-12 rounded-full bg-gradient-to-br from-[#6F2D5C] to-[#E96A8D] text-white flex items-center justify-center font-semibold">
        {label.slice(0, 1)}
      </div>
      <div>
        <div className="text-sm font-semibold">{label}</div>
        <div className="text-xs text-[#667085]">{sub}</div>
      </div>
    </button>
  );
}
