"use client";

import { ThemeBoundary } from "./theme-boundary";
import {
  BUSINESS_TYPE_LABELS,
  BUSINESS_TYPES,
  THEME_CATALOG,
  VISUAL_THEMES,
  type BusinessType,
  type VisualTheme,
} from "../theme";

const THEME_LABELS: Record<VisualTheme, string> = {
  salon: "Lumy Salão",
  barbershop: "Lumy Barbearia",
};

export function IdentityFields({
  businessType,
  visualTheme,
  onBusinessTypeChange,
  onVisualThemeChange,
  disabled = false,
}: {
  businessType: BusinessType;
  visualTheme: VisualTheme;
  onBusinessTypeChange: (type: BusinessType) => void;
  onVisualThemeChange: (theme: VisualTheme) => void;
  disabled?: boolean;
}) {
  return (
    <div className="space-y-5">
      <fieldset disabled={disabled}>
        <legend className="mb-2 text-sm font-medium">Tipo de empresa</legend>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          {BUSINESS_TYPES.map((type) => (
            <label
              key={type}
              className={`flex min-h-11 cursor-pointer items-center gap-2 rounded-md border px-3 py-2 text-sm focus-within:ring-2 focus-within:ring-[#6F2D5C] ${businessType === type ? "border-[#6F2D5C] bg-[#F7EFF3]" : "border-black/20"}`}
            >
              <input
                type="radio"
                name="business_type_choice"
                value={type}
                checked={businessType === type}
                onChange={() => onBusinessTypeChange(type)}
                className="h-4 w-4 accent-[#6F2D5C]"
              />
              <span>{BUSINESS_TYPE_LABELS[type]}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset disabled={disabled}>
        <legend className="mb-2 text-sm font-medium">Identidade visual</legend>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {VISUAL_THEMES.map((theme) => {
            const palette = THEME_CATALOG[theme].colors;
            return (
              <label
                key={theme}
                className={`flex min-h-11 cursor-pointer items-center gap-3 rounded-md border px-3 py-2 text-sm focus-within:ring-2 focus-within:ring-[#6F2D5C] ${visualTheme === theme ? "border-[#6F2D5C] bg-[#F7EFF3]" : "border-black/20"}`}
              >
                <input
                  type="radio"
                  name="visual_theme_choice"
                  value={theme}
                  checked={visualTheme === theme}
                  onChange={() => onVisualThemeChange(theme)}
                  className="h-4 w-4 accent-[#6F2D5C]"
                />
                <span
                  aria-hidden="true"
                  className="h-5 w-5 shrink-0 rounded-full border"
                  style={{ backgroundColor: palette.primary, borderColor: palette.border }}
                />
                <span>{THEME_LABELS[theme]}</span>
              </label>
            );
          })}
        </div>
      </fieldset>

      <div aria-label={`Prévia da identidade ${THEME_LABELS[visualTheme]}`}>
        <p className="mb-2 text-sm font-medium">Prévia</p>
        <ThemeBoundary theme={visualTheme}>
          <div className="rounded-lg border p-4" style={{ background: "var(--background)", borderColor: "var(--border)", color: "var(--foreground)" }}>
            <div className="mb-4 flex items-center justify-between gap-3">
              <div>
                <p className="font-semibold">Studio Exemplo</p>
                <p className="text-sm" style={{ color: "var(--muted-foreground)" }}>
                  {BUSINESS_TYPE_LABELS[businessType]}
                </p>
              </div>
              <span className="rounded-full px-3 py-1 text-xs" style={{ background: "var(--highlight)", color: "var(--primary)" }}>
                {THEME_LABELS[visualTheme]}
              </span>
            </div>
            <button
              type="button"
              disabled
              className="min-h-11 w-full rounded-md px-4 py-3 text-sm font-medium text-white"
              style={{ background: "var(--primary)" }}
            >
              Agendar horário
            </button>
          </div>
        </ThemeBoundary>
      </div>
    </div>
  );
}
