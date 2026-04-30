import { redirect } from "next/navigation";

import { MobileHeader } from "@/components/mobile/mobile-header";
import type { ComandaCard } from "@/features/comandas/types";
import { getMobileSession } from "@/lib/mobile/auth";
import { createServiceRoleClient } from "@/lib/supabase/server";

import { ComandaCardMobile } from "./_components/comanda-card-mobile";

type TicketRow = {
  id: string;
  public_id: number;
  customer_id: string | null;
  appointment_id: string | null;
  open_time: string;
  status: string;
  total_amount: number;
  customers: { id: string; name: string | null } | null;
  cashier_ticket_items: Array<{
    services: { name: string } | null;
    executor: { name: string | null } | null;
  }>;
};

function mapCard(row: TicketRow): ComandaCard {
  const firstExecutor = row.cashier_ticket_items.find((item) => item.executor?.name)?.executor;

  return {
    id: row.id,
    publicId: row.public_id,
    cmdNumber: `CMD-${row.public_id.toString().padStart(4, "0")}`,
    customerId: row.customer_id,
    customerName: row.customers?.name ?? null,
    appointmentId: row.appointment_id,
    scheduledTime: null,
    openTime: row.open_time,
    status: row.status as ComandaCard["status"],
    services: row.cashier_ticket_items.map((item) => item.services?.name ?? "Serviço"),
    professionalName: firstExecutor?.name ?? null,
    totalAmount: row.total_amount,
  };
}

function formatCurrency(centavos: number) {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: 0,
  }).format(centavos / 100);
}

export default async function MobileComandasPage() {
  const session = await getMobileSession();
  if (!session) redirect("/mobile/login");

  const admin = createServiceRoleClient();
  const { data, error } = await admin
    .from("cashier_tickets")
    .select(
      `
      id,
      public_id,
      customer_id,
      appointment_id,
      open_time,
      status,
      total_amount,
      customers!customer_id ( id, name ),
      cashier_ticket_items!cashier_ticket_id (
        services!service_id ( name ),
        executor:employees!cashier_ticket_items_executor_employee_id_fkey ( name )
      )
    `
    )
    .eq("salon_id", session.salonId)
    .neq("status", "cancelada")
    .is("deleted_at", null)
    .order("open_time", { ascending: false })
    .returns<TicketRow[]>();

  if (error) {
    console.error("[mobile/comandas]", error);
  }

  const comandas = (data ?? []).map(mapCard);
  const openComandas = comandas.filter((comanda) => comanda.status !== "finalizada");
  const openCount = openComandas.length;
  const totalOpen = openComandas.reduce((sum, comanda) => sum + comanda.totalAmount, 0);

  return (
    <div>
      <MobileHeader title="Comandas" />

      <div className="space-y-4 px-4 pb-4">
        <section className="grid grid-cols-2 gap-2">
          <div className="min-h-[72px] rounded-2xl border border-[#E7E1DC] bg-white p-3 text-center">
            <p className="text-lg font-bold text-[#1F2937]">{openCount}</p>
            <p className="text-[10px] text-[#667085]">Disponíveis</p>
          </div>
          <div className="min-h-[72px] min-w-0 rounded-2xl border border-[#E7E1DC] bg-white p-3 text-center">
            <p className="truncate text-sm font-bold text-[#1F2937]">{formatCurrency(totalOpen)}</p>
            <p className="text-[10px] text-[#667085]">Total aberto</p>
          </div>
        </section>

        <div className="space-y-3">
          {comandas.length === 0 ? (
            <div className="flex flex-col items-center gap-2 py-12 text-center">
              <p className="text-sm font-medium text-[#1F2937]">Nenhuma comanda</p>
              <p className="text-xs text-[#667085]">Sem comandas disponíveis.</p>
            </div>
          ) : (
            comandas.map((comanda) => <ComandaCardMobile key={comanda.id} comanda={comanda} />)
          )}
        </div>
      </div>
    </div>
  );
}
