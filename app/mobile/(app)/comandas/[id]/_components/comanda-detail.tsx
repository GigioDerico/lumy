"use client";

import { useQuery } from "@tanstack/react-query";
import { useParams } from "next/navigation";

import { MobileHeader } from "@/components/mobile/mobile-header";

import { AddServicePanel } from "./add-service-panel";

type TicketItem = {
  id: string;
  price: number;
  serviceId: string | null;
  servicePublicId: number | null;
  serviceName: string;
  executorId: string | null;
  executorPublicId: number | null;
  executorName: string;
};

type TicketDetail = {
  id: string;
  publicId: number;
  cmdNumber: string;
  customerName: string;
  customerPhone: string | null;
  status: "em_aberto" | "em_atendimento" | "finalizada" | "cancelada";
  totalAmount: number;
  openTime: string;
  closeTime: string | null;
  items: TicketItem[];
};

type ApiError = {
  error: string;
};

function formatCurrency(centavos: number) {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: 2,
  }).format(centavos / 100);
}

function getStatusLabel(status: TicketDetail["status"]) {
  if (status === "em_atendimento") return "Em atendimento";
  if (status === "finalizada") return "Finalizada";
  if (status === "cancelada") return "Cancelada";
  return "Aguardando";
}

async function fetchComandaDetail(id: string): Promise<TicketDetail> {
  const response = await fetch(`/api/mobile/comandas/${id}`);
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as ApiError | null;
    throw new Error(payload?.error ?? "not_found");
  }
  return response.json() as Promise<TicketDetail>;
}

export function ComandaDetail() {
  const params = useParams<{ id: string }>();
  const id = params.id;

  const { data, isLoading, error } = useQuery({
    queryKey: ["mobile", "comanda", id],
    queryFn: () => fetchComandaDetail(id),
  });

  if (isLoading) {
    return (
      <div>
        <MobileHeader title="Carregando..." backHref="/mobile/comandas" />
        <div className="flex items-center justify-center py-20">
          <p className="text-sm text-muted-foreground">Carregando comanda...</p>
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div>
        <MobileHeader title="Erro" backHref="/mobile/comandas" />
        <div className="flex flex-col items-center gap-2 py-20 text-center">
          <p className="text-sm font-medium text-foreground">Comanda não encontrada</p>
          <p className="text-xs text-muted-foreground">A comanda pode ter sido cancelada ou removida.</p>
        </div>
      </div>
    );
  }

  return (
    <div>
      <MobileHeader title={`CMD-${String(data.publicId).padStart(4, "0")}`} backHref="/mobile/comandas" />

      <div className="space-y-4 px-4 pb-4">
        <section className="rounded-2xl border border-border bg-card p-4">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="truncate text-base font-semibold text-foreground">
                {data.customerName}
              </p>
              <p className="text-xs text-muted-foreground">{data.customerPhone ?? "Sem telefone"}</p>
            </div>
            <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-[11px] font-medium text-primary">
              {getStatusLabel(data.status)}
            </span>
          </div>
        </section>

        <section className="rounded-2xl border border-border bg-card">
          <div className="border-b border-border px-4 py-3">
            <p className="text-sm font-semibold text-foreground">Serviços</p>
          </div>
          <div className="divide-y divide-border">
            {data.items.length === 0 ? (
              <p className="px-4 py-4 text-sm text-muted-foreground">Nenhum serviço na comanda.</p>
            ) : (
              data.items.map((item) => (
                <div key={item.id} className="flex items-start justify-between gap-2 px-4 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-foreground">
                      {item.serviceName}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">
                      {item.executorName}
                    </p>
                  </div>
                  <span className="shrink-0 text-sm font-semibold text-foreground">
                    {formatCurrency(item.price)}
                  </span>
                </div>
              ))
            )}
          </div>
        </section>

        <section className="rounded-2xl border border-border bg-card p-4">
          <div className="flex items-center justify-between">
            <span className="text-sm text-muted-foreground">Total</span>
            <span className="text-lg font-bold text-foreground">{formatCurrency(data.totalAmount)}</span>
          </div>
        </section>

        <AddServicePanel comandaId={data.id} status={data.status} />
      </div>
    </div>
  );
}
