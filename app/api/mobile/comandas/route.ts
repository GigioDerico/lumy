import { NextResponse } from "next/server";

import { getRequiredMobileEmployeeSession } from "@/features/mobile/server/session";
import { createServiceRoleClient } from "@/lib/supabase/server";

type TicketRow = {
  id: string;
  public_id: number;
  status: string;
  open_time: string;
  total_amount: number;
  customers: { id: string; name: string; phone: string | null } | null;
  cashier_ticket_items: Array<{
    id: string;
    price: number;
    services: { id: string; name: string; public_id: number } | null;
    executor: { id: string; name: string; public_id: number } | null;
  }>;
};

export async function GET() {
  const auth = await getRequiredMobileEmployeeSession();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const admin = createServiceRoleClient();
  const { data: rows, error } = await admin
    .from("cashier_tickets")
    .select(`
      id, public_id, status, open_time, total_amount,
      customers!customer_id ( id, name, phone ),
      cashier_ticket_items!cashier_ticket_id (
        id, price,
        services!service_id ( id, name, public_id ),
        executor:employees!cashier_ticket_items_executor_employee_id_fkey ( id, name, public_id )
      )
    `)
    .eq("salon_id", auth.session.salonId)
    .neq("status", "cancelada")
    .is("deleted_at", null)
    .order("open_time", { ascending: false })
    .returns<TicketRow[]>();

  if (error) {
    console.error("[api/mobile/comandas]", error);
    return NextResponse.json({ error: "internal_error" }, { status: 500 });
  }

  return NextResponse.json({
    comandas: (rows ?? []).map((ticket) => ({
      id: ticket.id,
      publicId: ticket.public_id,
      cmdNumber: `CMD-${String(ticket.public_id).padStart(4, "0")}`,
      customerName: ticket.customers?.name ?? "Cliente não informado",
      status: ticket.status,
      totalAmount: ticket.total_amount,
      openTime: ticket.open_time,
      services: ticket.cashier_ticket_items.map((item) => item.services?.name ?? "Serviço"),
    })),
  });
}
