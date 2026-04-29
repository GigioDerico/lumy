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
    <section className="rounded-2xl border border-[#E7E1DC] bg-white">
      <p className="border-b border-[#E7E1DC] px-4 py-3 text-sm font-semibold text-[#1F2937]">
        Detalhamento por dia
      </p>

      <div className="divide-y divide-[#E7E1DC]">
        {byDay.map((item) => (
          <div key={item.date} className="flex items-center justify-between px-4 py-3">
            <div>
              <p className="text-sm font-medium text-[#1F2937]">
                {new Date(`${item.date}T12:00:00`).toLocaleDateString("pt-BR", {
                  weekday: "long",
                  day: "2-digit",
                  month: "2-digit",
                })}
              </p>
              <p className="text-xs text-[#667085]">
                {item.attendances} atendimento{item.attendances !== 1 ? "s" : ""}
              </p>
            </div>
            <span className="text-sm font-semibold text-[#6F2D5C]">
              {formatCurrency(item.total)}
            </span>
          </div>
        ))}
      </div>
    </section>
  );
}
