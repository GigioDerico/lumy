"use client";
import type { PublicSalonResponse } from "@/features/booking/types";
import type { BookingState } from "@/app/agendar/[salonId]/booking-wizard";

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between py-2.5 border-b border-[#EFEAE4] text-sm last:border-0">
      <span className="text-[#667085]">{label}</span>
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
}: {
  data: PublicSalonResponse;
  state: BookingState;
  onBack: () => void;
  onConfirm: () => void;
  submitting: boolean;
}) {
  const service = data.services.find((s) => s.public_id === state.serviceId);
  const pro = data.professionals.find((p) => p.public_id === state.employeeId);
  const price = service ? (service.promotional_price ?? service.price) : 0;
  const start = state.startTime ? new Date(state.startTime) : null;

  return (
    <div className="flex flex-col gap-5">
      <div>
        <div className="text-xl font-bold">Confirmar agendamento</div>
        <div className="text-sm text-[#667085] mt-1">Revise antes de enviar</div>
      </div>
      <div className="bg-white border border-[#E7E1DC] rounded-2xl p-4">
        <Row label="Cliente" value={state.customerName} />
        <Row label="Serviço" value={service?.name ?? "—"} />
        <Row label="Profissional" value={pro?.name ?? "Sem preferência"} />
        <Row label="Data" value={start ? start.toLocaleDateString("pt-BR") : "—"} />
        <Row label="Horário" value={start ? start.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }) : "—"} />
        <Row label="Duração" value={`${service?.duration_minutes ?? 0} min`} />
        <div className="flex justify-between pt-3 mt-1 font-bold text-[#6F2D5C]">
          <span>Valor</span>
          <span>R$ {price.toFixed(2)}</span>
        </div>
      </div>
      <div className="flex gap-2.5">
        <button onClick={onBack} className="flex-1 min-h-[44px] rounded-full border-[1.5px] border-[#6F2D5C] text-[#6F2D5C] font-semibold">Voltar</button>
        <button disabled={submitting} onClick={onConfirm} className="flex-1 min-h-[44px] rounded-full bg-[#6F2D5C] text-white font-semibold disabled:opacity-40">
          {submitting ? "Enviando..." : "Confirmar"}
        </button>
      </div>
    </div>
  );
}
