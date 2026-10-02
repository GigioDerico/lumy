type ByDay = { date: string; attendances: number; total: number };
type Period = "today" | "week" | "month" | "custom";

const DAY_LABELS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

function formatCurrency(centavos: number) {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: 0,
  }).format(centavos / 100);
}

export function GanhosBarChart({
  byDay,
  period,
}: {
  byDay: ByDay[];
  period: Period;
}) {
  if (byDay.length === 0) {
    return (
      <div className="flex h-32 items-center justify-center">
        <p className="text-sm text-muted-foreground">Sem dados no período</p>
      </div>
    );
  }

  const maxTotal = Math.max(...byDay.map((item) => item.total), 1);

  return (
    <div className="space-y-2">
      <div className="flex h-24 items-end justify-between gap-1">
        {byDay.map((item) => {
          const ratio = Math.max((item.total / maxTotal) * 100, 6);
          const day = new Date(`${item.date}T12:00:00`);
          const label = period === "week" ? DAY_LABELS[day.getDay()] : item.date.slice(8, 10);

          return (
            <div key={item.date} className="flex min-w-0 flex-1 flex-col items-center gap-1">
              <div
                className="w-full rounded-t-md bg-primary/80"
                style={{ height: `${ratio}%` }}
                title={formatCurrency(item.total)}
              />
              <span className="text-[9px] text-muted-foreground">{label}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
