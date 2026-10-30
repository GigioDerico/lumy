"use client";
import type { PublicSalonResponse } from "@/features/booking/types";
import type { BookingState } from "@/features/booking/types";

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between border-b border-border-soft py-2.5 text-sm last:border-0">
      <span className="text-muted-foreground">{label}</span>
      <span className="font-semibold">{value}</span>
    </div>
  );
}

export function StepReview({
  data,
  state,
  onBack,
  onConfirm,
  submitting,
  verified,
}: {
  data: PublicSalonResponse;
  state: BookingState;
  onBack: () => void;
  onConfirm: () => void;
  submitting: boolean;
  verified: boolean;
}) {
  const service = data.services.find((s) => s.public_id === state.serviceId);
  const pro = data.professionals.find((p) => p.public_id === state.employeeId);
  const price = service ? (service.promotional_price ?? service.price) : 0;
  const start = state.startTime ? new Date(state.startTime) : null;

  return (
    <div className="flex flex-col gap-5">
      <div>
        <div className="text-xl font-bold">Confirmar agendamento</div>
        <div className="mt-1 text-sm text-muted-foreground">Revise antes de enviar</div>
      </div>
      <div className="rounded-2xl border border-border bg-card p-4">
        <Row label="Cliente" value={state.customerName} />
        <Row label="Serviço" value={service?.name ?? "—"} />
        <Row label="Profissional" value={pro?.name ?? "Sem preferência"} />
        <Row label="Data" value={start ? start.toLocaleDateString("pt-BR") : "—"} />
        <Row label="Horário" value={start ? start.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }) : "—"} />
        <Row label="Duração" value={`${service?.duration_minutes ?? 0} min`} />
        <div className="mt-1 flex justify-between pt-3 font-bold text-primary">
          <span>Valor</span>
          <span>R$ {price.toFixed(2)}</span>
        </div>
      </div>
      <div className="flex gap-2.5">
        <button onClick={onBack} className="min-h-[44px] flex-1 rounded-full border-[1.5px] border-primary font-semibold text-primary">Voltar</button>
        <button disabled={submitting || !verified} onClick={onConfirm} className="min-h-[44px] flex-1 rounded-full bg-primary font-semibold text-primary-foreground disabled:opacity-40">
          {submitting ? "Enviando..." : "Confirmar"}
        </button>
      </div>
    </div>
  );
}
