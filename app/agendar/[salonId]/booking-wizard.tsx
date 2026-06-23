"use client";
import { useState } from "react";
import type { PublicSalonResponse } from "@/features/booking/types";
import { StepBar } from "@/features/booking/components/step-bar";
import { StepCustomer } from "@/features/booking/components/step-customer";
import { StepService } from "@/features/booking/components/step-service";
import { StepProfessionalDatetime } from "@/features/booking/components/step-professional-datetime";
import { StepReview } from "@/features/booking/components/step-review";

export interface BookingState {
  phone: string;
  customerName: string;
  customerFound: boolean;
  serviceId: number | null;
  employeeId: number | null; // null => sem preferência
  date: string | null;
  startTime: string | null;
}

const TOTAL_STEPS = 5;

export function BookingWizard({
  salonId,
  initialData,
}: {
  salonId: string;
  initialData: PublicSalonResponse;
}) {
  const [step, setStep] = useState(1);
  const [state, setState] = useState<BookingState>({
    phone: "",
    customerName: "",
    customerFound: false,
    serviceId: null,
    employeeId: null,
    date: null,
    startTime: null,
  });

  const patch = (p: Partial<BookingState>) => setState((s) => ({ ...s, ...p }));

  return (
    <div className="flex flex-col min-h-screen bg-[#FAF7F5]">
      <header className="sticky top-0 z-50 bg-white border-b border-[#E7E1DC] px-5 py-4 flex items-center gap-3">
        <div className="w-9 h-9 rounded-lg bg-[#6F2D5C] flex items-center justify-center text-white">✦</div>
        <div>
          <h1 className="text-base font-bold text-[#1F2937]">Agendar Serviço</h1>
          <p className="text-xs text-[#667085]">{initialData.salon.name}</p>
        </div>
      </header>
      <main className="flex-1 overflow-y-auto px-4 py-5">
        <StepBar current={step} total={TOTAL_STEPS} />
        {step === 1 && (
          <StepCustomer salonId={salonId} state={state} patch={patch} onNext={() => setStep(2)} />
        )}
        {step === 2 && (
          <StepService
            services={initialData.services}
            selected={state.serviceId}
            onSelect={(id) => patch({ serviceId: id })}
            onBack={() => setStep(1)}
            onNext={() => setStep(3)}
          />
        )}
        {step === 3 && (
          <StepProfessionalDatetime
            salonId={salonId}
            professionals={initialData.professionals}
            state={state}
            patch={patch}
            onBack={() => setStep(2)}
            onNext={() => setStep(4)}
          />
        )}
        {step === 4 && (
          <StepReview data={initialData} state={state} onBack={() => setStep(3)} onConfirm={() => setStep(5)} submitting={false} />
        )}
      </main>
    </div>
  );
}
