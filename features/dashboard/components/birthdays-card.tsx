"use client";

import { Cake, Mail, Phone } from "lucide-react";
import { useState } from "react";

import { WhatsappIcon } from "@/components/icons/whatsapp-icon";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

import { useDashboardMetricsForPeriod } from "../hooks/use-dashboard-metrics";
import type { BirthdayPeriod, DashboardBirthday } from "../types";
import { BirthdayWhatsappDialog } from "./birthday-whatsapp-dialog";

function formatOccurrence(item: DashboardBirthday): string {
  return new Date(`${item.occurrence_date}T12:00:00`).toLocaleDateString("pt-BR", {
    timeZone: "America/Sao_Paulo",
    weekday: "short",
    day: "2-digit",
    month: "2-digit",
  });
}

function ContactLine({ item }: { item: DashboardBirthday }) {
  if (item.phone) {
    return (
      <span className="inline-flex min-w-0 items-center gap-1.5 truncate text-xs text-muted-foreground">
        <Phone className="size-3.5 shrink-0" />
        <span className="truncate">{item.phone}</span>
      </span>
    );
  }

  if (item.email) {
    return (
      <span className="inline-flex min-w-0 items-center gap-1.5 truncate text-xs text-muted-foreground">
        <Mail className="size-3.5 shrink-0" />
        <span className="truncate">{item.email}</span>
      </span>
    );
  }

  return <span className="text-xs text-muted-foreground">Sem contato</span>;
}

export function BirthdaysCard() {
  const [period, setPeriod] = useState<BirthdayPeriod>("week");
  const [selected, setSelected] = useState<DashboardBirthday | null>(null);
  const { data, isLoading, isError, refetch } = useDashboardMetricsForPeriod(period);

  return (
    <article className="rounded-2xl border border-border/60 bg-card p-4 shadow-sm md:p-6">
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="inline-flex items-center gap-2 text-sm font-semibold">
            <Cake className="size-4 text-muted-foreground" />
            Aniversariantes
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {period === "week" ? "Semana atual" : "Hoje"}
          </p>
        </div>

        <div className="grid min-h-11 grid-cols-2 rounded-full bg-muted p-1">
          {([
            ["week", "Semana"],
            ["today", "Hoje"],
          ] as const).map(([value, label]) => (
            <Button
              key={value}
              type="button"
              variant={period === value ? "default" : "ghost"}
              size="sm"
              className={cn("h-9 px-4", period !== value && "hover:bg-background/70")}
              onClick={() => setPeriod(value)}
            >
              {label}
            </Button>
          ))}
        </div>
      </div>

      {isLoading ? (
        <Skeleton className="h-[180px] rounded-xl" />
      ) : isError ? (
        <div className="rounded-xl border border-destructive/40 bg-destructive/5 px-4 py-3 text-sm text-destructive">
          Não foi possível carregar aniversariantes.{" "}
          <button
            type="button"
            onClick={() => void refetch()}
            className="font-semibold underline underline-offset-2 hover:no-underline"
          >
            Tentar novamente
          </button>
        </div>
      ) : !data || data.birthdays.length === 0 ? (
        <div className="flex min-h-[160px] flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed border-border/50 py-8 text-center text-muted-foreground">
          <span className="flex size-10 items-center justify-center rounded-full bg-muted">
            <Cake className="size-5" />
          </span>
          <p className="text-sm">Nenhum aniversariante {period === "week" ? "nesta semana" : "hoje"}</p>
        </div>
      ) : (
        <ul className="divide-y divide-border/60">
          {data.birthdays.map((item) => (
            <li key={item.id} className="flex min-h-14 items-center justify-between gap-3 py-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold">{item.name}</p>
                <ContactLine item={item} />
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
                  {formatOccurrence(item)}
                </span>
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  disabled={!item.phone}
                  onClick={() => setSelected(item)}
                  title={item.phone ? "Parabenizar no WhatsApp" : "Sem telefone cadastrado"}
                  aria-label="Parabenizar no WhatsApp"
                  className="size-11 rounded-full text-emerald-600 hover:bg-emerald-50 hover:text-emerald-700"
                >
                  <WhatsappIcon className="size-5" />
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <BirthdayWhatsappDialog
        birthday={selected}
        open={selected !== null}
        onOpenChange={(open) => {
          if (!open) setSelected(null);
        }}
      />
    </article>
  );
}
