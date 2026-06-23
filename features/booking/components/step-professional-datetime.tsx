"use client";
import { useMemo } from "react";
import type { PublicProfessional, BookingConfigPublic, BookingState } from "@/features/booking/types";
import { usePublicAvailability } from "@/features/booking/hooks/use-public-availability";

// Dias abertos (por dia da semana) dentro do horizonte; até `max` chips.
function openDays(openWeekdays: number[], maxAdvanceDays: number, max = 14): { iso: string; name: string; num: number }[] {
  const names = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
  const set = new Set(openWeekdays);
  const out: { iso: string; name: string; num: number }[] = [];
  const horizon = Math.min(maxAdvanceDays, 90);
  for (let i = 0; i <= horizon && out.length < max; i++) {
    const d = new Date();
    d.setDate(d.getDate() + i);
    if (set.has(d.getDay())) {
      out.push({ iso: d.toISOString().slice(0, 10), name: names[d.getDay()], num: d.getDate() });
    }
  }
  return out;
}

function fmtTime(iso: string): string {
  return new Date(iso).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
}

export function StepProfessionalDatetime({
  salonId,
  professionals,
  booking,
  state,
  patch,
  onBack,
  onNext,
}: {
  salonId: string;
  professionals: PublicProfessional[];
  booking: BookingConfigPublic;
  state: BookingState;
  patch: (p: Partial<BookingState>) => void;
  onBack: () => void;
  onNext: () => void;
}) {
  const days = useMemo(
    () => openDays(booking.open_weekdays, booking.max_advance_days),
    [booking.open_weekdays, booking.max_advance_days]
  );
  const { data, isFetching } = usePublicAvailability({
    salonId,
    serviceId: state.serviceId,
    employeeId: state.employeeId,
    date: state.date,
  });

  const rows = data?.rows ?? [];
  const serviceMin = data?.service_minutes ?? 0;
  const hasFree = rows.some((r) => r.status === "free");

  const proSelected = (id: number | null) => state.employeeId === id;

  function selectedEndLabel(startIso: string): string {
    const end = new Date(new Date(startIso).getTime() + serviceMin * 60_000);
    return end.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  }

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
        {!state.date && <p className="text-xs text-[#667085]">Escolha uma data acima.</p>}
        {state.date && isFetching && <p className="text-xs text-[#667085]">Carregando horários...</p>}
        {state.date && !isFetching && !hasFree && (
          <p className="text-xs text-[#667085]">Sem horários disponíveis neste dia.</p>
        )}

        {state.date && !isFetching && hasFree && (
          <div className="rounded-2xl border border-[#E7E1DC] bg-white overflow-hidden">
            {rows.map((row) => {
              const selected = state.startTime === row.start_time;
              const time = fmtTime(row.start_time);

              if (row.status === "free") {
                return (
                  <div key={row.start_time} className="flex items-stretch border-b border-[#EFEAE4] last:border-0">
                    <div className="w-16 shrink-0 px-3 py-3 text-[12px] font-medium text-[#667085] tabular-nums">{time}</div>
                    <button
                      onClick={() =>
                        patch({ startTime: row.start_time, employeeId: state.employeeId ?? row.employee_public_id ?? null })
                      }
                      className={`flex-1 m-1.5 rounded-lg px-3 py-2 text-left text-[13px] min-h-[44px] transition ${
                        selected ? "bg-[#6F2D5C] text-white font-semibold" : "bg-[#F7EFF3] text-[#6F2D5C] active:bg-[#efe2ea]"
                      }`}
                    >
                      {selected ? (
                        <span className="flex flex-col">
                          <span>Selecionado {time}</span>
                          <span className="text-[11px] opacity-80">término ~{selectedEndLabel(row.start_time)} ({serviceMin}min)</span>
                        </span>
                      ) : (
                        "Disponível"
                      )}
                    </button>
                  </div>
                );
              }

              // busy / unavailable (só aparecem quando um profissional específico é escolhido)
              return (
                <div key={row.start_time} className="flex items-stretch border-b border-[#EFEAE4] last:border-0">
                  <div className="w-16 shrink-0 px-3 py-3 text-[12px] font-medium text-[#667085] tabular-nums">{time}</div>
                  <div className="flex-1 m-1.5 rounded-lg bg-[#EFEAE4] px-3 py-2 text-[12px] text-[#98908a] flex items-center min-h-[44px]">
                    {row.status === "busy" ? "Ocupado" : "Indisponível"}
                  </div>
                </div>
              );
            })}
          </div>
        )}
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
