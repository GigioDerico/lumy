"use client";
import { useState } from "react";
import { maskPhone, isValidMobile } from "@/features/booking/lib/phone";
import { useCustomerLookup } from "@/features/booking/hooks/use-customer-lookup";
import type { BookingState } from "@/app/agendar/[salonId]/booking-wizard";

export function StepCustomer({
  salonId,
  state,
  patch,
  onNext,
}: {
  salonId: string;
  state: BookingState;
  patch: (p: Partial<BookingState>) => void;
  onNext: () => void;
}) {
  const lookup = useCustomerLookup(salonId);
  const [checked, setChecked] = useState(false);

  const phoneValid = isValidMobile(state.phone);
  const canProceed = phoneValid && (state.customerFound || state.customerName.trim().length > 0);

  async function handlePhoneBlur() {
    if (!phoneValid) return;
    const r = await lookup.mutateAsync(state.phone);
    setChecked(true);
    patch({ customerFound: r.found, customerName: r.found ? (r.name ?? "") : "" });
  }

  return (
    <div className="flex flex-col gap-5">
      <div>
        <div className="text-xl font-bold text-[#1F2937]">Qual é o seu WhatsApp?</div>
        <div className="text-sm text-[#667085] mt-1">Usamos para confirmar seu agendamento</div>
      </div>

      <div className="flex flex-col gap-1.5">
        <label className="text-sm font-medium">Celular <span className="text-red-600">*</span></label>
        <input
          inputMode="numeric"
          value={maskPhone(state.phone)}
          onChange={(e) => { patch({ phone: e.target.value, customerFound: false }); setChecked(false); }}
          onBlur={handlePhoneBlur}
          placeholder="(11) 99999-9999"
          className="min-h-[44px] border-[1.5px] border-[#E7E1DC] rounded-xl px-3.5 py-3 text-[15px] outline-none focus:border-[#6F2D5C]"
        />
      </div>

      {checked && state.customerFound && (
        <div className="flex flex-col gap-1.5">
          <label className="text-sm font-medium">Nome</label>
          <input
            value={state.customerName}
            onChange={(e) => patch({ customerName: e.target.value })}
            className="min-h-[44px] border-[1.5px] border-[#E7E1DC] rounded-xl px-3.5 py-3 text-[15px] outline-none focus:border-[#6F2D5C]"
          />
        </div>
      )}

      {checked && !state.customerFound && (
        <div className="flex flex-col gap-1.5">
          <label className="text-sm font-medium">Seu nome <span className="text-red-600">*</span></label>
          <input
            autoFocus
            value={state.customerName}
            onChange={(e) => patch({ customerName: e.target.value })}
            placeholder="Digite seu nome"
            className="min-h-[44px] border-[1.5px] border-[#E7E1DC] rounded-xl px-3.5 py-3 text-[15px] outline-none focus:border-[#6F2D5C]"
          />
        </div>
      )}

      <button
        disabled={!canProceed}
        onClick={onNext}
        className="mt-auto min-h-[44px] rounded-full bg-[#6F2D5C] text-white font-semibold py-3 disabled:opacity-40"
      >
        Próximo
      </button>
    </div>
  );
}
