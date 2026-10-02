import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";

function shiftDate(date: string, deltaDays: number) {
  const base = new Date(`${date}T12:00:00`);
  base.setDate(base.getDate() + deltaDays);
  return base.toISOString().slice(0, 10);
}

function formatDateLabel(date: string) {
  return new Date(`${date}T12:00:00`).toLocaleDateString("pt-BR", {
    weekday: "long",
    day: "2-digit",
    month: "2-digit",
  });
}

function getTodaySp() {
  return new Date().toLocaleDateString("sv", { timeZone: "America/Sao_Paulo" });
}

export function AgendaNav({ date }: { date: string }) {
  const prevDate = shiftDate(date, -1);
  const nextDate = shiftDate(date, 1);
  const today = getTodaySp();

  return (
    <div className="rounded-2xl border border-border bg-card p-3">
      <div className="flex items-center justify-between gap-2">
        <Link
          href={`/mobile/agenda?date=${prevDate}`}
          className="flex h-11 w-11 items-center justify-center rounded-full border border-border text-foreground"
          aria-label="Dia anterior"
        >
          <ChevronLeft className="size-5" />
        </Link>

        <p className="truncate text-sm font-medium text-foreground capitalize">
          {formatDateLabel(date)}
        </p>

        <Link
          href={`/mobile/agenda?date=${nextDate}`}
          className="flex h-11 w-11 items-center justify-center rounded-full border border-border text-foreground"
          aria-label="Próximo dia"
        >
          <ChevronRight className="size-5" />
        </Link>
      </div>

      <div className="mt-2 flex justify-center">
        <Link
          href={`/mobile/agenda?date=${today}`}
          className="min-h-11 rounded-full bg-primary/10 px-4 py-2 text-sm font-medium text-primary"
        >
          Hoje
        </Link>
      </div>
    </div>
  );
}
