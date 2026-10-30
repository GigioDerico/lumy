"use client";
import { useState } from "react";
import type { PublicSalonResponse } from "@/features/booking/types";
import { StepBar } from "@/features/booking/components/step-bar";
import { StepCustomer } from "@/features/booking/components/step-customer";
import { StepService } from "@/features/booking/components/step-service";
import { StepProfessionalDatetime } from "@/features/booking/components/step-professional-datetime";
import { StepReview } from "@/features/booking/components/step-review";
import { useCreatePublicBooking } from "@/features/booking/hooks/use-create-public-booking";
import { TurnstileWidget } from "@/features/booking/components/turnstile-widget";
import { StepSuccess } from "@/features/booking/components/step-success";
import { toast } from "sonner";
import type { BookingState, CreateBookingResponse } from "@/features/booking/types";
import { usePublicSalon } from "@/features/booking/hooks/use-public-salon";
import { ThemeBoundary } from "@/features/establishment-theme/components/theme-boundary";
import { DocumentThemeSync } from "@/features/establishment-theme/components/document-theme-sync";
import { resolveVisualTheme } from "@/features/establishment-theme/theme";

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

  const [token, setToken] = useState("");
  const [result, setResult] = useState<CreateBookingResponse | null>(null);
  const create = useCreatePublicBooking();
  const salonQuery = usePublicSalon(salonId, initialData);
  const visualTheme = resolveVisualTheme(
    salonQuery.data?.salon.visual_theme ?? initialData.salon.visual_theme,
  );

  async function handleConfirm() {
    if (!token) { toast.error("Confirme que você não é um robô."); return; }
    try {
      const r = await create.mutateAsync({
        salonId,
        customer: { name: state.customerName, phone: state.phone },
        service_id: state.serviceId!,
        employee_id: state.employeeId, // null => sem preferência
        start_time: state.startTime!,
        turnstileToken: token,
      });
      setResult(r);
      setStep(5);
    } catch (e) {
      if ((e as Error).message === "slot_taken") {
        toast.error("Esse horário acabou de ser ocupado. Escolha outro.");
        setStep(3);
      } else {
        toast.error("Não foi possível enviar. Tente novamente.");
      }
    }
  }

  return (
    <ThemeBoundary theme={visualTheme}>
      <DocumentThemeSync theme={visualTheme} />
      <div className="flex min-h-dvh flex-col bg-background">
        <header className="sticky top-0 z-50 flex items-center gap-3 border-b border-border bg-card px-5 py-4">
          <div className="flex size-11 items-center justify-center rounded-lg bg-primary text-white">✦</div>
          <div>
            <h1 className="text-base font-bold text-foreground">Agendar Serviço</h1>
            <p className="text-xs text-muted-foreground">{initialData.salon.name}</p>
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
              booking={initialData.booking}
              state={state}
              patch={patch}
              onBack={() => setStep(2)}
              onNext={() => setStep(4)}
            />
          )}
          {step === 4 && (
            <div className="flex flex-col gap-4">
              <StepReview data={initialData} state={state} onBack={() => setStep(3)} onConfirm={handleConfirm} submitting={create.isPending} verified={Boolean(token)} />
              <TurnstileWidget onToken={setToken} />
            </div>
          )}
          {step === 5 && result && (
            <StepSuccess result={result} onFinish={() => { window.location.reload(); }} />
          )}
        </main>
      </div>
    </ThemeBoundary>
  );
}
