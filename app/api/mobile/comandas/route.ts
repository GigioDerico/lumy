import { type NextRequest, NextResponse } from "next/server";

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

function getBrTodayRange() {
  const now = new Date();
  const brNow = new Date(now.getTime() - 3 * 60 * 60 * 1000);
  const dateStr = brNow.toISOString().slice(0, 10);
  const start = `${dateStr}T00:00:00-03:00`;
  const end = `${dateStr}T23:59:59-03:00`;
  return { start, end };
}

export async function GET(request: NextRequest) {
  const auth = await getRequiredMobileEmployeeSession();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { searchParams } = request.nextUrl;
  const defaultRange = getBrTodayRange();
  const startDate = searchParams.get("startDate") || defaultRange.start;
  const endDate = searchParams.get("endDate") || defaultRange.end;
  const statusParam = searchParams.get("status") || "em_aberto,em_atendimento";
  const statuses = statusParam.split(",").map((s) => s.trim()).filter(Boolean);

  const admin = createServiceRoleClient();
  let builder = admin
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
    .is("deleted_at", null)
    .gte("open_time", startDate)
    .lte("open_time", endDate)
    .order("open_time", { ascending: false });

  if (statuses.length > 0) {
    builder = builder.in("status", statuses);
  }

  const { data: rows, error } = await builder.returns<TicketRow[]>();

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
