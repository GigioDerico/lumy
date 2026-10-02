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
        <div className="mt-1 text-sm text-muted-foreground">Escolha quem atende e quando</div>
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
                  sel ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card"
                }`}
              >
                <span className={`text-[10px] uppercase ${sel ? "text-primary-foreground/70" : "text-muted-foreground"}`}>{d.name}</span>
                <span className="text-base font-bold">{d.num}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <div className="text-[13px] font-semibold mb-2.5">Horário</div>
        {!state.date && <p className="text-xs text-muted-foreground">Escolha uma data acima.</p>}
        {state.date && isFetching && <p className="text-xs text-muted-foreground">Carregando horários...</p>}
        {state.date && !isFetching && !hasFree && (
          <p className="text-xs text-muted-foreground">Sem horários disponíveis neste dia.</p>
        )}

        {state.date && !isFetching && hasFree && (
          <div className="overflow-hidden rounded-2xl border border-border bg-card">
            {rows.map((row) => {
              const selected = state.startTime === row.start_time;
              const time = fmtTime(row.start_time);

              if (row.status === "free") {
                return (
                  <div key={row.start_time} className="flex items-stretch border-b border-border-soft last:border-0">
                    <div className="w-16 shrink-0 px-3 py-3 text-[12px] font-medium tabular-nums text-muted-foreground">{time}</div>
                    <button
                      onClick={() =>
                        patch({ startTime: row.start_time, employeeId: state.employeeId ?? row.employee_public_id ?? null })
                      }
                      className={`flex-1 m-1.5 rounded-lg px-3 py-2 text-left text-[13px] min-h-[44px] transition ${
                        selected ? "bg-primary font-semibold text-primary-foreground" : "bg-highlight text-primary active:bg-highlight-hover"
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
                <div key={row.start_time} className="flex items-stretch border-b border-border-soft last:border-0">
                  <div className="w-16 shrink-0 px-3 py-3 text-[12px] font-medium tabular-nums text-muted-foreground">{time}</div>
                  <div className="m-1.5 flex min-h-[44px] flex-1 items-center rounded-lg bg-surface-disabled px-3 py-2 text-[12px] text-muted-foreground">
                    {row.status === "busy" ? "Ocupado" : "Indisponível"}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="flex gap-2.5 mt-2">
        <button onClick={onBack} className="min-h-[44px] flex-1 rounded-full border-[1.5px] border-primary font-semibold text-primary">Voltar</button>
        <button disabled={!state.startTime} onClick={onNext} className="min-h-[44px] flex-1 rounded-full bg-primary font-semibold text-primary-foreground disabled:opacity-40">Próximo</button>
      </div>
    </div>
  );
}

function ProCard({ label, sub, selected, onClick }: { label: string; sub: string; selected: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className={`flex items-center gap-3 text-left border-[1.5px] rounded-2xl p-3.5 bg-white ${
      selected ? "border-primary bg-highlight ring-2 ring-primary/10" : "border-border"
      }`}
    >
      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-br from-primary to-decorative font-semibold text-primary-foreground">
        {label.slice(0, 1)}
      </div>
      <div>
        <div className="text-sm font-semibold">{label}</div>
        <div className="text-xs text-muted-foreground">{sub}</div>
      </div>
    </button>
  );
}
