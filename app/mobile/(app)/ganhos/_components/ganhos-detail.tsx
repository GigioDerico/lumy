type ByDay = { date: string; attendances: number; total: number };

function formatCurrency(centavos: number) {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: 2,
  }).format(centavos / 100);
}

export function GanhosDetail({ byDay }: { byDay: ByDay[] }) {
  if (byDay.length === 0) {
    return null;
  }

  return (
    <section className="rounded-2xl border border-border bg-card">
      <p className="border-b border-border px-4 py-3 text-sm font-semibold text-foreground">
        Detalhamento por dia
      </p>

      <div className="divide-y divide-border">
        {byDay.map((item) => (
          <div key={item.date} className="flex items-center justify-between px-4 py-3">
            <div>
              <p className="text-sm font-medium text-foreground">
                {new Date(`${item.date}T12:00:00`).toLocaleDateString("pt-BR", {
                  weekday: "long",
                  day: "2-digit",
                  month: "2-digit",
                })}
              </p>
              <p className="text-xs text-muted-foreground">
                {item.attendances} atendimento{item.attendances !== 1 ? "s" : ""}
              </p>
            </div>
            <span className="text-sm font-semibold text-primary">
              {formatCurrency(item.total)}
            </span>
          </div>
        ))}
      </div>
    </section>
  );
}
