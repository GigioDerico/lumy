import { notFound, redirect } from "next/navigation";

import { MobileHeader } from "@/components/mobile/mobile-header";
import { getMobileSession } from "@/lib/mobile/auth";
import { createServiceRoleClient } from "@/lib/supabase/server";

import { AddServicePanel } from "./_components/add-service-panel";

type TicketItem = {
  id: string;
  price: number;
  services: { id: string; name: string; public_id: number } | null;
  employees: { id: string; name: string; public_id: number } | null;
  executor: { id: string; name: string; public_id: number } | null;
};

type TicketDetail = {
  id: string;
  public_id: number;
  status: "em_aberto" | "em_atendimento" | "finalizada" | "cancelada";
  open_time: string;
  close_time: string | null;
  total_amount: number;
  customers: { id: string; name: string | null; phone: string | null } | null;
  cashier_ticket_items: TicketItem[];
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

export default async function MobileComandaDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const session = await getMobileSession();
  if (!session) redirect("/mobile/login");

  const admin = createServiceRoleClient();
  const { data, error } = await admin
    .from("cashier_tickets")
    .select(
      `
      id,
      public_id,
      status,
      open_time,
      close_time,
      total_amount,
      customers!customer_id ( id, name, phone ),
      cashier_ticket_items!cashier_ticket_id (
        id,
        price,
        services!service_id ( id, name, public_id ),
        employees!employee_id ( id, name, public_id ),
        executor:employees!cashier_ticket_items_executor_employee_id_fkey ( id, name, public_id )
      )
    `
    )
    .eq("id", id)
    .eq("salon_id", session.salonId)
    .is("deleted_at", null)
    .maybeSingle<TicketDetail>();

  if (error) {
    console.error("[mobile/comandas/:id]", error);
  }

  if (!data || data.status === "cancelada") {
    notFound();
  }

  return (
    <div>
      <MobileHeader title={`CMD-${String(data.public_id).padStart(4, "0")}`} backHref="/mobile/comandas" />

      <div className="space-y-4 px-4 pb-4">
        <section className="rounded-2xl border border-[#E7E1DC] bg-white p-4">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="truncate text-base font-semibold text-[#1F2937]">
                {data.customers?.name ?? "Cliente não informado"}
              </p>
              <p className="text-xs text-[#667085]">{data.customers?.phone ?? "Sem telefone"}</p>
            </div>
            <span className="rounded-full bg-[#6F2D5C]/10 px-2.5 py-0.5 text-[11px] font-medium text-[#6F2D5C]">
              {getStatusLabel(data.status)}
            </span>
          </div>
        </section>

        <section className="rounded-2xl border border-[#E7E1DC] bg-white">
          <div className="border-b border-[#E7E1DC] px-4 py-3">
            <p className="text-sm font-semibold text-[#1F2937]">Serviços</p>
          </div>
          <div className="divide-y divide-[#E7E1DC]">
            {data.cashier_ticket_items.length === 0 ? (
              <p className="px-4 py-4 text-sm text-[#667085]">Nenhum serviço na comanda.</p>
            ) : (
              data.cashier_ticket_items.map((item) => (
                <div key={item.id} className="flex items-start justify-between gap-2 px-4 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-[#1F2937]">
                      {item.services?.name ?? "Serviço"}
                    </p>
                    <p className="truncate text-xs text-[#667085]">
                      {item.executor?.name ?? item.employees?.name ?? "Executor não informado"}
                    </p>
                  </div>
                  <span className="shrink-0 text-sm font-semibold text-[#1F2937]">
                    {formatCurrency(item.price)}
                  </span>
                </div>
              ))
            )}
          </div>
        </section>

        <section className="rounded-2xl border border-[#E7E1DC] bg-white p-4">
          <div className="flex items-center justify-between">
            <span className="text-sm text-[#667085]">Total</span>
            <span className="text-lg font-bold text-[#1F2937]">{formatCurrency(data.total_amount)}</span>
          </div>
        </section>

        <AddServicePanel comandaId={data.id} status={data.status} />
      </div>
    </div>
  );
}
