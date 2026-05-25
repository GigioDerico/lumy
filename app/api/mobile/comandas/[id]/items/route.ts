import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { getRequiredMobileEmployeeSession } from "@/features/mobile/server/session";
import { createServiceRoleClient } from "@/lib/supabase/server";

const AddItemSchema = z.object({
  servicePublicId: z.coerce.number().int().min(1),
});

type TicketRow = {
  id: string;
  status: string;
  total_amount: number;
};

type ServiceRow = {
  id: string;
  price: number;
  active: boolean;
};

async function recomputeTicketTotal(
  admin: ReturnType<typeof createServiceRoleClient>,
  ticketId: string,
  salonId: string
) {
  const { data: items, error: itemsError } = await admin
    .from("cashier_ticket_items")
    .select("price")
    .eq("cashier_ticket_id", ticketId)
    .eq("salon_id", salonId)
    .is("deleted_at", null)
    .returns<Array<{ price: number | null }>>();

  if (itemsError) throw itemsError;

  const newTotal = (items ?? []).reduce(
    (sum, item) => sum + (item.price ?? 0),
    0
  );

  const { error: updateError } = await admin
    .from("cashier_tickets")
    .update({ total_amount: newTotal })
    .eq("id", ticketId)
    .eq("salon_id", salonId);

  if (updateError) throw updateError;
  return newTotal;
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const auth = await getRequiredMobileEmployeeSession();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const body = (await request.json().catch(() => null)) as unknown;
  const parsed = AddItemSchema.safeParse(body ?? {});
  if (!parsed.success) {
    return NextResponse.json(
      { error: "validation_error", details: parsed.error.issues[0]?.message },
      { status: 400 }
    );
  }

  const admin = createServiceRoleClient();

  try {
    const { data: ticket, error: ticketError } = await admin
      .from("cashier_tickets")
      .select("id, status, total_amount")
      .eq("id", id)
      .eq("salon_id", auth.session.salonId)
      .is("deleted_at", null)
      .maybeSingle<TicketRow>();

    if (ticketError) throw ticketError;
    if (!ticket || ticket.status === "cancelada") {
      return NextResponse.json({ error: "not_found" }, { status: 404 });
    }
    if (ticket.status === "finalizada") {
      return NextResponse.json({ error: "comanda_finalizada" }, { status: 422 });
    }

    const { data: service, error: serviceError } = await admin
      .from("services")
      .select("id, price, active")
      .eq("public_id", parsed.data.servicePublicId)
      .eq("salon_id", auth.session.salonId)
      .is("deleted_at", null)
      .maybeSingle<ServiceRow>();

    if (serviceError) throw serviceError;
    if (!service || !service.active) {
      return NextResponse.json({ error: "service_not_found" }, { status: 404 });
    }

    const { error: insertError } = await admin.from("cashier_ticket_items").insert({
      salon_id: auth.session.salonId,
      cashier_ticket_id: ticket.id,
      service_id: service.id,
      employee_id: auth.session.employeeId,
      executor_employee_id: auth.session.employeeId,
      price: service.price,
    });

    if (insertError) {
      console.error("[api/mobile/comandas/:id/items] insert", insertError);
      return NextResponse.json({ error: "internal_error" }, { status: 500 });
    }

    if (ticket.status === "em_aberto") {
      await admin
        .from("cashier_tickets")
        .update({ status: "em_atendimento" })
        .eq("id", ticket.id)
        .eq("salon_id", auth.session.salonId);
    }

    const newTotal = await recomputeTicketTotal(admin, ticket.id, auth.session.salonId);

    return NextResponse.json({ success: true, newTotal }, { status: 201 });
  } catch (error) {
    console.error("[api/mobile/comandas/:id/items]", error);
    return NextResponse.json({ error: "internal_error" }, { status: 500 });
  }
}
