type AgendaItem = {
  id: string;
  status: string;
  startTime: string;
  endTime: string;
  customerName: string;
  customerPhone: string | null;
  serviceName: string;
  durationMinutes: number;
  professionalName: string;
  comandaStatus: string | null;
};

function statusText(status: string) {
  if (status === "Confirmado") return "Confirmado";
  if (status === "Finalizado") return "Finalizado";
  if (status === "Cancelado") return "Cancelado";
  return "Pendente";
}

function comandaStatusText(status: string | null) {
  if (!status) return "Sem comanda";
  if (status === "em_atendimento") return "Comanda em atendimento";
  if (status === "finalizada") return "Comanda finalizada";
  return "Comanda aberta";
}

export function AgendaItemCard({ item }: { item: AgendaItem }) {
  return (
    <article className="rounded-2xl border border-border bg-card p-4">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-foreground">{item.customerName}</p>
          <p className="truncate text-xs text-muted-foreground">{item.serviceName}</p>
        </div>
        <p className="shrink-0 text-sm font-semibold text-primary">
          {new Date(item.startTime).toLocaleTimeString("pt-BR", {
            hour: "2-digit",
            minute: "2-digit",
          })}
        </p>
      </div>

      <div className="mt-2 flex flex-wrap gap-2">
        <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-[11px] font-medium text-primary">
          {statusText(item.status)}
        </span>
        <span className="rounded-full bg-background px-2.5 py-0.5 text-[11px] text-muted-foreground">
          {comandaStatusText(item.comandaStatus)}
        </span>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2 text-xs text-muted-foreground">
        <p className="truncate">Profissional: {item.professionalName}</p>
        <p className="truncate">Duração: {item.durationMinutes} min</p>
      </div>
    </article>
  );
}
