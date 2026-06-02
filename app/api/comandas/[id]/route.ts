import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { createServerClient, createServiceRoleClient } from "@/lib/supabase/server";

const ALLOWED_ROLES = ["admin", "receptionist", "professional"] as const;

const UpdateComandaSchema = z.object({
  customerId: z.string().uuid().optional(),
  servicePublicIds: z.array(z.coerce.number().int().min(1)).min(1).optional(),
  employeePublicId: z.coerce.number().int().min(1).optional(),
});

async function getAuthenticatedProfile() {
  const supabase = await createServerClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) return { profile: null, unauthorized: true as const };

  const adminClient = createServiceRoleClient();
  const { data: profile } = await adminClient
    .from("profiles")
    .select("role, salon_id")
    .eq("user_id", user.id)
    .maybeSingle<{ role: string; salon_id: string }>();

  if (!profile || !(ALLOWED_ROLES as readonly string[]).includes(profile.role)) {
    return { profile: null, unauthorized: !profile as true };
  }
  return { profile, unauthorized: false as const };
}

async function recomputeTicketTotal(
  adminClient: ReturnType<typeof createServiceRoleClient>,
  ticketId: string,
  salonId: string
) {
  const { data: items, error: itemsError } = await adminClient
    .from("cashier_ticket_items")
    .select("price, quantity")
    .eq("cashier_ticket_id", ticketId)
    .eq("salon_id", salonId)
    .is("deleted_at", null)
    .returns<Array<{ price: number | null; quantity: number | null }>>();

  if (itemsError) throw itemsError;

  const total = (items ?? []).reduce(
    (sum, item) => sum + (item.price ?? 0) * (item.quantity ?? 1),
    0
  );

  const { error: updateError } = await adminClient
    .from("cashier_tickets")
    .update({ total_amount: total })
    .eq("id", ticketId)
    .eq("salon_id", salonId);

  if (updateError) throw updateError;
  return total;
}

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const auth = await getAuthenticatedProfile();
  if (auth.unauthorized || !auth.profile) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const adminClient = createServiceRoleClient();

  try {
    const { data: ticket, error } = await adminClient
      .from("cashier_tickets")
      .select(`
        id, public_id, status, open_time, close_time, total_amount, appointment_id,
        customer_id,
        customers!customer_id ( id, name, phone ),
        cashier_ticket_items!cashier_ticket_id (
          id, price,
          services!service_id ( id, name, public_id ),
          employees!employee_id ( id, name, public_id ),
          executor:employees!cashier_ticket_items_executor_employee_id_fkey ( id, name, public_id )
        )
      `)
      .eq("id", id)
      .eq("salon_id", auth.profile.salon_id)
      .is("deleted_at", null)
      .maybeSingle();

    if (error) throw error;
    if (!ticket) return NextResponse.json({ error: "not_found" }, { status: 404 });

    return NextResponse.json(ticket);
  } catch {
    return NextResponse.json({ error: "internal_error" }, { status: 500 });
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const auth = await getAuthenticatedProfile();
  if (auth.unauthorized || !auth.profile) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const body = (await request.json().catch(() => null)) as unknown;
  const parsed = UpdateComandaSchema.safeParse(body ?? {});
  if (!parsed.success) {
    return NextResponse.json(
      { error: "validation_error", details: parsed.error.issues[0]?.message },
      { status: 400 }
    );
  }

  const adminClient = createServiceRoleClient();

  try {
    const { data: ticket } = await adminClient
      .from("cashier_tickets")
      .select("id, status")
      .eq("id", id)
      .eq("salon_id", auth.profile.salon_id)
      .is("deleted_at", null)
      .maybeSingle<{ id: string; status: string }>();

    if (!ticket) return NextResponse.json({ error: "not_found" }, { status: 404 });
    if (ticket.status === "finalizada") {
      return NextResponse.json({ error: "comanda_finalizada" }, { status: 422 });
    }
    if (ticket.status === "cancelada") {
      return NextResponse.json({ error: "comanda_locked" }, { status: 422 });
    }

    const updates: Record<string, unknown> = {};
    if (parsed.data.customerId) {
      const { data: customer, error: customerError } = await adminClient
        .from("customers")
        .select("id")
        .eq("id", parsed.data.customerId)
        .eq("salon_id", auth.profile.salon_id)
        .is("deleted_at", null)
        .maybeSingle<{ id: string }>();

      if (customerError) throw customerError;
      if (!customer) {
        return NextResponse.json({ error: "customer_not_found" }, { status: 404 });
      }

      updates.customer_id = parsed.data.customerId;
    }

    let replacementItems: Array<{
      salon_id: string;
      cashier_ticket_id: string;
      service_id: string;
      employee_id: string;
      executor_employee_id: string;
      price: number;
      quantity: number;
    }> | null = null;

    if (parsed.data.servicePublicIds && parsed.data.employeePublicId) {
      const { data: employee, error: employeeError } = await adminClient
        .from("employees")
        .select("id")
        .eq("public_id", parsed.data.employeePublicId)
        .eq("salon_id", auth.profile.salon_id)
        .is("deleted_at", null)
        .maybeSingle<{ id: string }>();

      if (employeeError) throw employeeError;
      if (!employee) {
        return NextResponse.json({ error: "employee_not_found" }, { status: 404 });
      }

      const { data: services, error: servicesError } = await adminClient
        .from("services")
        .select("id, price")
        .in("public_id", parsed.data.servicePublicIds)
        .eq("salon_id", auth.profile.salon_id)
        .eq("active", true)
        .is("deleted_at", null)
        .returns<Array<{ id: string; price: number }>>();

      if (servicesError) throw servicesError;
      if (!services || services.length !== parsed.data.servicePublicIds.length) {
        return NextResponse.json({ error: "service_not_found" }, { status: 404 });
      }

      replacementItems = services.map((s) => ({
        salon_id: auth.profile.salon_id,
        cashier_ticket_id: id,
        service_id: s.id,
        employee_id: employee.id,
        executor_employee_id: employee.id,
        price: s.price,
        quantity: 1,
      }));
    }

    if (Object.keys(updates).length > 0) {
      const { error: updateTicketError } = await adminClient
        .from("cashier_tickets")
        .update(updates)
        .eq("id", id)
        .eq("salon_id", auth.profile.salon_id);

      if (updateTicketError) throw updateTicketError;
    }

    if (replacementItems) {
      const { error: deleteItemsError } = await adminClient
        .from("cashier_ticket_items")
        .delete()
        .eq("cashier_ticket_id", id)
        .eq("salon_id", auth.profile.salon_id);

      if (deleteItemsError) throw deleteItemsError;

      const { error: insertItemsError } = await adminClient
        .from("cashier_ticket_items")
        .insert(replacementItems);

      if (insertItemsError) throw insertItemsError;

      await recomputeTicketTotal(adminClient, id, auth.profile.salon_id);
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("[api/comandas/:id] patch", error);
    return NextResponse.json({ error: "internal_error" }, { status: 500 });
  }
}

// DELETE /api/comandas/[id] — exclui (soft delete) a comanda.
// Apenas admin e recepcionista. Comanda finalizada não pode ser excluída.
const DELETE_ALLOWED_ROLES = ["admin", "receptionist"] as const;

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const auth = await getAuthenticatedProfile();
  if (auth.unauthorized || !auth.profile) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  if (!(DELETE_ALLOWED_ROLES as readonly string[]).includes(auth.profile.role)) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  const adminClient = createServiceRoleClient();

  try {
    const { data: ticket } = await adminClient
      .from("cashier_tickets")
      .select("id, status")
      .eq("id", id)
      .eq("salon_id", auth.profile.salon_id)
      .is("deleted_at", null)
      .maybeSingle<{ id: string; status: string }>();

    if (!ticket) {
      return NextResponse.json({ error: "not_found" }, { status: 404 });
    }

    if (ticket.status === "finalizada") {
      return NextResponse.json({ error: "comanda_finalizada" }, { status: 422 });
    }

    const deletedAt = new Date().toISOString();

    const { error: deleteItemsError } = await adminClient
      .from("cashier_ticket_items")
      .update({ deleted_at: deletedAt })
      .eq("cashier_ticket_id", id)
      .eq("salon_id", auth.profile.salon_id)
      .is("deleted_at", null);

    if (deleteItemsError) throw deleteItemsError;

    const { error: deleteTicketError } = await adminClient
      .from("cashier_tickets")
      .update({ deleted_at: deletedAt })
      .eq("id", id)
      .eq("salon_id", auth.profile.salon_id);

    if (deleteTicketError) throw deleteTicketError;

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("[api/comandas/:id] delete", error);
    return NextResponse.json({ error: "internal_error" }, { status: 500 });
  }
}
