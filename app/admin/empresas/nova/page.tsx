"use client";

import { useActionState } from "react";
import Link from "next/link";

import { createSalonWithAdmin } from "@/features/admin/actions/create-salon";
import type { CreateSalonState } from "@/features/admin/actions/create-salon";
import { IdentityFields } from "@/features/establishment-theme/components/identity-fields";
import {
  DEFAULT_BUSINESS_TYPE,
  DEFAULT_VISUAL_THEME,
  getSuggestedTheme,
  type BusinessType,
  type VisualTheme,
} from "@/features/establishment-theme/theme";
import { useState } from "react";

const PLANS = [
  { id: "basic",      label: "Básico" },
  { id: "pro",        label: "Pro" },
  { id: "enterprise", label: "Enterprise" },
] as const;

export default function NovaEmpresaPage() {
  const [businessType, setBusinessType] = useState<BusinessType>(DEFAULT_BUSINESS_TYPE);
  const [visualTheme, setVisualTheme] = useState<VisualTheme>(DEFAULT_VISUAL_THEME);
  const [themeWasChosen, setThemeWasChosen] = useState(false);
  const [state, action, isPending] = useActionState<CreateSalonState, FormData>(
    createSalonWithAdmin,
    null,
  );

  function handleBusinessTypeChange(type: BusinessType) {
    setBusinessType(type);
    if (!themeWasChosen) setVisualTheme(getSuggestedTheme(type));
  }

  function handleVisualThemeChange(theme: VisualTheme) {
    setThemeWasChosen(true);
    setVisualTheme(theme);
  }

  if (state?.success) {
    return (
      <section className="mx-auto max-w-lg">
        <div className="mb-6">
          <Link href="/admin/empresas" className="text-sm text-[#6F2D5C]">
            ← Empresas
          </Link>
        </div>
        <div className="rounded-lg border border-green-200 bg-green-50 p-6">
          <h2 className="mb-2 text-lg font-semibold text-green-800">
            Empresa “{state.salonName}” criada!
          </h2>
          <p className="mb-4 text-sm text-green-700">
            Guarde a senha temporária abaixo. Ela não será exibida novamente.
          </p>
          <div className="rounded bg-white p-3 font-mono text-sm">
            {state.tempPassword}
          </div>
          <div className="mt-4">
            <Link
              href="/admin/empresas"
              className="inline-block rounded-md bg-[#6F2D5C] px-4 py-3 text-sm font-medium text-white"
            >
              Voltar para Empresas
            </Link>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="mx-auto max-w-lg">
      <div className="mb-6">
        <Link href="/admin/empresas" className="text-sm text-[#6F2D5C]">
          ← Empresas
        </Link>
      </div>
      <h1 className="mb-6 text-2xl font-semibold text-[#6F2D5C]">Nova empresa</h1>

      {state && !state.success ? (
        <p className="mb-4 rounded bg-red-50 px-3 py-2 text-sm text-red-700">
          {state.error}
        </p>
      ) : null}

      <form action={action} className="space-y-4">
        <div>
          <label htmlFor="name" className="mb-1 block text-sm font-medium">
            Nome da empresa
          </label>
          <input
            id="name"
            name="name"
            type="text"
            required
            minLength={2}
            className="w-full rounded-md border border-black/20 px-3 py-3 text-sm focus:border-[#6F2D5C] focus:outline-none"
            placeholder="Ex: Studio Aline ou Barbearia Central"
          />
        </div>

        <div>
          <label htmlFor="admin_name" className="mb-1 block text-sm font-medium">
            Nome do administrador
          </label>
          <input
            id="admin_name"
            name="admin_name"
            type="text"
            required
            minLength={2}
            className="w-full rounded-md border border-black/20 px-3 py-3 text-sm focus:border-[#6F2D5C] focus:outline-none"
            placeholder="Ex: Ana Silva"
          />
        </div>

        <div>
          <label htmlFor="email" className="mb-1 block text-sm font-medium">
            E-mail do administrador
          </label>
          <input
            id="email"
            name="email"
            type="email"
            required
            className="w-full rounded-md border border-black/20 px-3 py-3 text-sm focus:border-[#6F2D5C] focus:outline-none"
            placeholder="admin@salao.com"
          />
        </div>

        <input type="hidden" name="business_type" value={businessType} />
        <input type="hidden" name="visual_theme" value={visualTheme} />
        <IdentityFields
          businessType={businessType}
          visualTheme={visualTheme}
          onBusinessTypeChange={handleBusinessTypeChange}
          onVisualThemeChange={handleVisualThemeChange}
          disabled={isPending}
        />

        <div>
          <label htmlFor="plan_id" className="mb-1 block text-sm font-medium">
            Plano
          </label>
          <select
            id="plan_id"
            name="plan_id"
            className="w-full rounded-md border border-black/20 px-3 py-3 text-sm focus:border-[#6F2D5C] focus:outline-none"
          >
            <option value="">Nenhum</option>
            {PLANS.map((p) => (
              <option key={p.id} value={p.id}>{p.label}</option>
            ))}
          </select>
        </div>

        <button
          type="submit"
          disabled={isPending}
          className="w-full rounded-md bg-[#6F2D5C] py-3 text-sm font-medium text-white hover:bg-[#5a2449] disabled:opacity-60"
        >
          {isPending ? "Criando..." : "Criar empresa"}
        </button>
      </form>
    </section>
  );
}
