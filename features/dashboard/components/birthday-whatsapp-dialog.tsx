"use client";

import { Gift } from "lucide-react";
import { useMemo, useState } from "react";

import { WhatsappIcon } from "@/components/icons/whatsapp-icon";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useSalon } from "@/components/shared/salon-context";
import { cn } from "@/lib/utils";

import { useServices } from "@/features/services/hooks/use-services";
import {
  buildBirthdayMessage,
  buildBirthdayWhatsappUrl,
  type DiscountUnit,
} from "../lib/birthday-whatsapp";
import type { DashboardBirthday } from "../types";

interface BirthdayWhatsappDialogProps {
  birthday: DashboardBirthday | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function BirthdayWhatsappDialog({ birthday, open, onOpenChange }: BirthdayWhatsappDialogProps) {
  const { salonName } = useSalon();
  const { data: servicesData, isLoading: servicesLoading } = useServices({ limit: 500 });

  const [includeGift, setIncludeGift] = useState(false);
  const [discountValue, setDiscountValue] = useState("");
  const [discountUnit, setDiscountUnit] = useState<DiscountUnit>("percent");
  const [serviceId, setServiceId] = useState<string>(""); // "" => todos os serviços

  const services = useMemo(
    () => (servicesData?.services ?? []).filter((s) => s.active),
    [servicesData]
  );

  const parsedDiscount = Number(discountValue.replace(",", "."));
  const giftValid = includeGift && parsedDiscount > 0;

  const gift = giftValid
    ? {
        discountValue: parsedDiscount,
        discountUnit,
        serviceName: serviceId
          ? services.find((s) => String(s.id) === serviceId)?.name ?? null
          : null,
      }
    : null;

  const args = birthday
    ? {
        customerName: birthday.name,
        customerPhone: birthday.phone ?? "",
        salonName,
        gift,
      }
    : null;

  const preview = args ? buildBirthdayMessage(args) : "";
  const hasPhone = Boolean(birthday?.phone);
  const canSend = hasPhone && (!includeGift || giftValid);

  function handleSend() {
    if (!args || !canSend) return;
    window.open(buildBirthdayWhatsappUrl(args), "_blank", "noopener,noreferrer");
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <WhatsappIcon className="size-5 text-emerald-600" />
            Parabenizar no WhatsApp
          </DialogTitle>
          <DialogDescription>
            {birthday ? birthday.name : ""}
            {hasPhone ? ` · ${birthday?.phone}` : " · sem telefone cadastrado"}
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-4">
          {/* Presente */}
          <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border border-border/60 bg-muted/30 px-4 py-3">
            <input
              type="checkbox"
              checked={includeGift}
              onChange={(e) => setIncludeGift(e.target.checked)}
              className="size-5 shrink-0 rounded border-border text-primary focus:ring-primary/30"
            />
            <span className="flex items-center gap-2 text-sm font-medium">
              <Gift className="size-4 text-primary" />
              Incluir um presente (desconto)
            </span>
          </label>

          {includeGift && (
            <div className="flex flex-col gap-4 rounded-xl border border-border/60 p-4">
              <div className="flex flex-col gap-2">
                <Label htmlFor="birthday-discount">Valor do desconto</Label>
                <div className="flex gap-2">
                  <Input
                    id="birthday-discount"
                    inputMode="decimal"
                    placeholder={discountUnit === "percent" ? "Ex.: 20" : "Ex.: 30,00"}
                    value={discountValue}
                    onChange={(e) => setDiscountValue(e.target.value)}
                    className="flex-1"
                  />
                  <div className="grid grid-cols-2 rounded-lg bg-muted p-1">
                    {([
                      ["percent", "%"],
                      ["reais", "R$"],
                    ] as const).map(([unit, label]) => (
                      <button
                        key={unit}
                        type="button"
                        onClick={() => setDiscountUnit(unit)}
                        className={cn(
                          "min-h-9 rounded-md px-3 text-sm font-medium transition-colors",
                          discountUnit === unit
                            ? "bg-background text-foreground shadow-sm"
                            : "text-muted-foreground"
                        )}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
                {includeGift && !giftValid && (
                  <p className="text-xs text-destructive">Informe um valor de desconto maior que zero.</p>
                )}
              </div>

              <div className="flex flex-col gap-2">
                <Label htmlFor="birthday-service">Serviço</Label>
                <select
                  id="birthday-service"
                  value={serviceId}
                  onChange={(e) => setServiceId(e.target.value)}
                  disabled={servicesLoading}
                  className="min-h-11 rounded-lg border border-border bg-background px-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30 disabled:opacity-50"
                >
                  <option value="">Todos os serviços</option>
                  {services.map((s) => (
                    <option key={s.id} value={String(s.id)}>
                      {s.name}
                    </option>
                  ))}
                </select>
                <p className="text-xs text-muted-foreground">
                  Deixe em &quot;Todos os serviços&quot; para um desconto geral.
                </p>
              </div>
            </div>
          )}

          {/* Preview da mensagem */}
          <div className="flex flex-col gap-2">
            <Label>Prévia da mensagem</Label>
            <pre className="max-h-48 overflow-y-auto whitespace-pre-wrap rounded-xl bg-muted/40 p-4 text-sm font-sans text-foreground">
              {preview}
            </pre>
          </div>
        </div>

        <DialogFooter>
          <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button
            type="button"
            onClick={handleSend}
            disabled={!canSend}
            className="bg-emerald-600 text-white hover:bg-emerald-700"
          >
            <WhatsappIcon className="size-4" />
            Abrir WhatsApp
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
