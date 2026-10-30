"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Check, Copy } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { saveBookingConfig } from "../actions";
import { WEEKDAY_LABELS, type BookingConfig, type DayConfig } from "../types";

function TimeInput({
  value,
  onChange,
  disabled,
}: {
  value: string | null;
  onChange: (v: string | null) => void;
  disabled?: boolean;
}) {
  return (
    <input
      type="time"
      value={value ?? ""}
      disabled={disabled}
      onChange={(e) => onChange(e.target.value || null)}
      className="h-10 w-[110px] rounded-xl border border-border/80 bg-card px-3 text-sm text-foreground shadow-sm outline-none focus-visible:border-primary/30 focus-visible:ring-2 focus-visible:ring-primary/20 disabled:opacity-50"
    />
  );
}

export function BookingSettingsForm({ initial, salonId }: { initial: BookingConfig; salonId: string }) {
  const [days, setDays] = useState<DayConfig[]>(initial.days);
  const [maxAdvance, setMaxAdvance] = useState<number>(initial.max_advance_days);
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState(false);
  const [bookingUrl, setBookingUrl] = useState("");

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setBookingUrl(`${window.location.origin}/agendar/${salonId}`);
  }, [salonId]);

  async function copyBookingUrl() {
    try {
      await navigator.clipboard.writeText(bookingUrl);
      setCopied(true);
      toast.success("Link copiado!");
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Não foi possível copiar. Copie manualmente.");
    }
  }

  function patchDay(weekday: number, patch: Partial<DayConfig>) {
    setDays((prev) => prev.map((d) => (d.weekday === weekday ? { ...d, ...patch } : d)));
  }

  async function handleSave() {
    setSaving(true);
    try {
      const result = await saveBookingConfig({ days, max_advance_days: maxAdvance });
      if (!result.success) {
        toast.error(result.error);
        return;
      }
      toast.success("Parâmetros de agendamento salvos!");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-border bg-card p-5 shadow-sm">
        <Label htmlFor="bookingUrl">Link de agendamento</Label>
        <p className="mt-1 text-xs text-muted-foreground">
          Compartilhe com seus clientes para que agendem online.
        </p>
        <div className="mt-2 flex flex-col gap-2 sm:flex-row">
          <Input
            id="bookingUrl"
            type="text"
            readOnly
            value={bookingUrl}
            onFocus={(event) => event.currentTarget.select()}
            className="min-w-0 flex-1 font-mono text-xs"
          />
          <Button
            type="button"
            variant="outline"
            onClick={copyBookingUrl}
            disabled={!bookingUrl}
            className="min-h-11 shrink-0 gap-2"
          >
            {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
            {copied ? "Copiado" : "Copiar"}
          </Button>
        </div>
      </div>

      <div className="rounded-xl border border-border bg-card p-5 shadow-sm">
        <h2 className="text-base font-semibold text-foreground">Dias e horários</h2>
        <p className="text-sm text-muted-foreground">
          Defina quando os clientes podem agendar. Use o segundo bloco para pausas (ex.: almoço).
        </p>

        <div className="mt-4 space-y-3">
          {days.map((d) => (
            <div
              key={d.weekday}
              className="flex flex-col gap-3 rounded-xl border border-border/60 p-3 sm:flex-row sm:items-center"
            >
              <label className="flex w-32 shrink-0 items-center gap-2">
                <input
                  type="checkbox"
                  checked={d.is_open}
                  onChange={(e) => patchDay(d.weekday, { is_open: e.target.checked })}
                  className="size-4 accent-primary"
                />
                <span className="text-sm font-medium">{WEEKDAY_LABELS[d.weekday]}</span>
              </label>

              {d.is_open ? (
                <div className="flex flex-wrap items-center gap-2">
                  <TimeInput value={d.block1_start} onChange={(v) => patchDay(d.weekday, { block1_start: v })} />
                  <span className="text-xs text-muted-foreground">às</span>
                  <TimeInput value={d.block1_end} onChange={(v) => patchDay(d.weekday, { block1_end: v })} />
                  <span className="mx-1 text-xs text-muted-foreground">|</span>
                  <TimeInput value={d.block2_start} onChange={(v) => patchDay(d.weekday, { block2_start: v })} />
                  <span className="text-xs text-muted-foreground">às</span>
                  <TimeInput value={d.block2_end} onChange={(v) => patchDay(d.weekday, { block2_end: v })} />
                  <span className="text-[11px] text-muted-foreground">(2º bloco opcional)</span>
                </div>
              ) : (
                <span className="text-sm text-muted-foreground">Fechado</span>
              )}
            </div>
          ))}
        </div>
      </div>

      <div className="rounded-xl border border-border bg-card p-5 shadow-sm">
        <h2 className="text-base font-semibold text-foreground">Antecedência</h2>
        <p className="text-sm text-muted-foreground">Até quantos dias à frente o cliente pode agendar.</p>
        <div className="mt-3 flex items-center gap-2">
          <Label htmlFor="maxAdvance" className="sr-only">
            Dias à frente
          </Label>
          <Input
            id="maxAdvance"
            type="number"
            min={1}
            max={365}
            value={maxAdvance}
            onChange={(e) => setMaxAdvance(Number(e.target.value))}
            className="w-28"
          />
          <span className="text-sm text-muted-foreground">dias</span>
        </div>
      </div>

      <Button onClick={handleSave} disabled={saving} className="min-h-11">
        {saving ? "Salvando..." : "Salvar parâmetros"}
      </Button>
    </div>
  );
}
