"use client";

import { useState, useTransition } from "react";
import { IdentityFields } from "@/features/establishment-theme/components/identity-fields";
import type { BusinessType, VisualTheme } from "@/features/establishment-theme/theme";
import { updateSalonIdentity } from "../actions/update-salon-identity";

export function SalonIdentityForm({
  salonId,
  businessType: initialBusinessType,
  visualTheme: initialVisualTheme,
}: {
  salonId: string;
  businessType: BusinessType;
  visualTheme: VisualTheme;
}) {
  const [businessType, setBusinessType] = useState(initialBusinessType);
  const [visualTheme, setVisualTheme] = useState(initialVisualTheme);
  const [savedIdentity, setSavedIdentity] = useState({
    businessType: initialBusinessType,
    visualTheme: initialVisualTheme,
  });
  const [message, setMessage] = useState<{ kind: "success" | "error"; text: string } | null>(null);
  const [pending, startTransition] = useTransition();
  const hasChanges =
    businessType !== savedIdentity.businessType || visualTheme !== savedIdentity.visualTheme;

  function saveIdentity() {
    setMessage(null);
    startTransition(async () => {
      const result = await updateSalonIdentity({
        salonId,
        business_type: businessType,
        visual_theme: visualTheme,
      });

      if (result.success) {
        setSavedIdentity({ businessType, visualTheme });
        setMessage({ kind: "success", text: "Identidade da empresa atualizada." });
        return;
      }

      const text = result.error === "UNAUTHORIZED"
        ? "Você não tem permissão para alterar esta empresa."
        : result.error === "VALIDATION_ERROR"
          ? "Confira os dados selecionados e tente novamente."
          : "Não foi possível salvar. Sua seleção continua disponível para tentar novamente.";
      setMessage({ kind: "error", text });
    });
  }

  return (
    <section aria-labelledby="salon-identity-title" className="mb-8 rounded-xl border border-black/10 bg-white p-4 md:p-6">
      <h2 id="salon-identity-title" className="mb-4 text-lg font-semibold">Identidade da empresa</h2>
      <IdentityFields
        businessType={businessType}
        visualTheme={visualTheme}
        onBusinessTypeChange={setBusinessType}
        onVisualThemeChange={setVisualTheme}
        disabled={pending}
      />
      <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center">
        <button
          type="button"
          onClick={saveIdentity}
          disabled={pending || !hasChanges}
          className="min-h-11 w-full rounded-md bg-[#6F2D5C] px-5 py-3 text-sm font-medium text-white disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
        >
          {pending ? "Salvando…" : "Salvar identidade"}
        </button>
        {message && (
          <p role={message.kind === "error" ? "alert" : "status"} className="text-sm">
            {message.text}
          </p>
        )}
      </div>
    </section>
  );
}
