import { type NextRequest, NextResponse } from "next/server";

import { getRequiredMobileEmployeeSession } from "@/features/mobile/server/session";
import { createServiceRoleClient } from "@/lib/supabase/server";

type TicketRow = {
  id: string;
  public_id: number;
  status: string;
  open_time: string;
  close_time: string | null;
  total_amount: number;
  customers: { id: string; name: string; phone: string | null } | null;
  cashier_ticket_items: Array<{
    id: string;
    price: number;
    services: { id: string; name: string; public_id: number } | null;
    executor: { id: string; name: string; public_id: number } | null;
  }>;
};

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const auth = await getRequiredMobileEmployeeSession();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const admin = createServiceRoleClient();
  const { data: ticket, error } = await admin
    .from("cashier_tickets")
    .select(`
      id, public_id, status, open_time, close_time, total_amount,
      customers!customer_id ( id, name, phone ),
      cashier_ticket_items!cashier_ticket_id (
        id, price,
        services!service_id ( id, name, public_id ),
        executor:employees!cashier_ticket_items_executor_employee_id_fkey ( id, name, public_id )
      )
    `)
    .eq("id", id)
    .eq("salon_id", auth.session.salonId)
    .is("deleted_at", null)
    .maybeSingle<TicketRow>();

  if (error) {
    console.error("[api/mobile/comandas/:id]", error);
    return NextResponse.json({ error: "internal_error" }, { status: 500 });
  }

  if (!ticket || ticket.status === "cancelada") {
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  }

  return NextResponse.json({
    id: ticket.id,
    publicId: ticket.public_id,
    cmdNumber: `CMD-${String(ticket.public_id).padStart(4, "0")}`,
    customerName: ticket.customers?.name ?? "Cliente não informado",
    customerPhone: ticket.customers?.phone ?? null,
    status: ticket.status,
    totalAmount: ticket.total_amount,
    openTime: ticket.open_time,
    closeTime: ticket.close_time,
    items: ticket.cashier_ticket_items.map((item) => ({
      id: item.id,
      price: item.price,
      serviceId: item.services?.id ?? null,
      servicePublicId: item.services?.public_id ?? null,
      serviceName: item.services?.name ?? "Serviço",
      executorId: item.executor?.id ?? null,
      executorPublicId: item.executor?.public_id ?? null,
      executorName: item.executor?.name ?? "Profissional",
    })),
  });
}
