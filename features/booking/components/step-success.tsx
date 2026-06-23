"use client";
import type { CreateBookingResponse } from "@/features/booking/types";

export function StepSuccess({ result, onFinish }: { result: CreateBookingResponse; onFinish: () => void }) {
  return (
    <div className="flex flex-col items-center text-center gap-2">
      <div className="w-20 h-20 rounded-full bg-green-100 flex items-center justify-center mb-2">
        <svg viewBox="0 0 24 24" className="w-10 h-10 text-green-600" fill="none" stroke="currentColor" strokeWidth={2}>
          <polyline points="20 6 9 17 4 12" />
        </svg>
      </div>
      <div className="text-2xl font-bold">Solicitação enviada!</div>
      <p className="text-sm text-[#667085] leading-relaxed">
        Sua solicitação foi enviada ao salão <strong>{result.salon_name}</strong>. Você receberá a
        confirmação em breve.
      </p>
      <div className="w-full bg-[#F7EFF3] border border-[#E7E1DC] rounded-xl p-3.5 mt-2 text-sm">
        <div className="font-semibold">Protocolo</div>
        <div className="text-[#667085]">AGD-{result.public_id}</div>
      </div>
      <button onClick={onFinish} className="w-full min-h-[44px] rounded-full bg-[#6F2D5C]/10 text-[#6F2D5C] font-semibold mt-3">
        Fechar
      </button>
    </div>
  );
}
