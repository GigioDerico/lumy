import Link from "next/link";
import { format } from "date-fns";

type MobileComandaSummary = {
  id: string;
  customerName: string;
  totalAmount: number;
  status: "em_aberto" | "em_atendimento" | "finalizada";
  openTime: string;
  services: string[];
};

function formatCurrency(centavos: number) {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: 2,
  }).format(centavos / 100);
}

function StatusBadge({ status }: { status: MobileComandaSummary["status"] }) {
  if (status === "em_atendimento") {
    return (
      <span className="inline-flex rounded-full bg-primary/10 px-2.5 py-0.5 text-[11px] font-medium text-primary">
        Em atendimento
      </span>
    );
  }

  if (status === "finalizada") {
    return (
      <span className="inline-flex rounded-full bg-muted px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground">
        Finalizada
      </span>
    );
  }

  return (
    <span className="inline-flex rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-medium text-amber-700">
      Aguardando
    </span>
  );
}

function Initials({ name }: { name: string | null }) {
  if (!name) {
    return (
      <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-border text-sm font-semibold text-muted-foreground">
        ?
      </span>
    );
  }

  const parts = name.trim().split(/\s+/).filter(Boolean);
  const first = parts[0]?.[0] ?? "";
  const last = parts.length > 1 ? parts[parts.length - 1]?.[0] ?? "" : "";
  const initials = `${first}${last || parts[0]?.[1] || ""}`.toUpperCase();

  return (
    <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-semibold text-primary">
      {initials}
    </span>
  );
}

export function ComandaCardMobile({ comanda }: { comanda: MobileComandaSummary }) {
  const time = comanda.openTime;

  return (
    <Link
      href={`/mobile/comandas/${comanda.id}`}
      className="flex items-center gap-3 rounded-2xl border border-border bg-card p-4 shadow-sm active:bg-background"
    >
      <Initials name={comanda.customerName} />
      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-2">
          <p className="truncate font-semibold text-foreground">
            {comanda.customerName ?? "Cliente não informado"}
          </p>
          <p className="shrink-0 text-sm font-semibold text-foreground">
            {formatCurrency(comanda.totalAmount)}
          </p>
        </div>

        <div className="mt-1 flex items-center gap-2">
          <StatusBadge status={comanda.status} />
          <span className="text-xs text-muted-foreground">{format(new Date(time), "HH:mm")}</span>
        </div>

        {comanda.services.length > 0 ? (
          <p className="mt-1 truncate text-xs text-muted-foreground">
            {comanda.services.join(" • ")}
          </p>
        ) : null}
      </div>
    </Link>
  );
}
