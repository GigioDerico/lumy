import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { createServerClient, createServiceRoleClient } from "@/lib/supabase/server";

const ALLOWED_ROLES = ["admin", "receptionist", "professional"] as const;

const AddItemSchema = z.object({
  servicePublicId: z.coerce.number().int().min(1),
  employeePublicId: z.coerce.number().int().min(1),
});

async function getAuthenticatedProfile() {
  const supabase = await createServerClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) return { profile: null, unauthorized: true as const };

  const adminClient = createServiceRoleClient();
  const { data: profile } = await adminClient
    .from("profiles")
    .select("role, salon_id, user_id")
    .eq("user_id", user.id)
    .maybeSingle<{ role: string; salon_id: string; user_id: string }>();

  if (!profile || !(ALLOWED_ROLES as readonly string[]).includes(profile.role)) {
    return { profile: null, unauthorized: true as const };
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

  const { error: updateError } = await adminClient
    .from("cashier_tickets")
    .update({ total_amount: newTotal })
    .eq("id", ticketId)
    .eq("salon_id", salonId);

  if (updateError) throw updateError;
  return newTotal;
}

// POST /api/comandas/[id]/items — adiciona um serviço à comanda
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const auth = await getAuthenticatedProfile();
  if (auth.unauthorized || !auth.profile) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const body = (await request.json().catch(() => null)) as unknown;
  const parsed = AddItemSchema.safeParse(body ?? {});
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
      .select("id, status, total_amount")
      .eq("id", id)
      .eq("salon_id", auth.profile.salon_id)
      .is("deleted_at", null)
      .maybeSingle<{ id: string; status: string; total_amount: number }>();

    if (!ticket) return NextResponse.json({ error: "not_found" }, { status: 404 });
    if (["finalizada", "cancelada"].includes(ticket.status)) {
      return NextResponse.json({ error: "comanda_locked" }, { status: 422 });
    }

    const [
      { data: employee, error: employeeError },
      { data: service, error: serviceError },
    ] = await Promise.all([
      adminClient
        .from("employees")
        .select("id")
        .eq("public_id", parsed.data.employeePublicId)
        .eq("salon_id", auth.profile.salon_id)
        .is("deleted_at", null)
        .maybeSingle<{ id: string }>(),
      adminClient
        .from("services")
        .select("id, price, name")
        .eq("public_id", parsed.data.servicePublicId)
        .eq("salon_id", auth.profile.salon_id)
        .eq("active", true)
        .is("deleted_at", null)
        .maybeSingle<{ id: string; price: number; name: string }>(),
    ]);

    if (employeeError || serviceError) {
      throw employeeError ?? serviceError;
    }
    if (!employee) return NextResponse.json({ error: "employee_not_found" }, { status: 404 });
    if (!service) return NextResponse.json({ error: "service_not_found" }, { status: 404 });

    const { error: insertError } = await adminClient.from("cashier_ticket_items").insert({
      salon_id: auth.profile.salon_id,
      cashier_ticket_id: id,
      service_id: service.id,
      employee_id: employee.id,
      executor_employee_id: employee.id,
      price: service.price,
    });

    if (insertError) throw insertError;

    if (ticket.status === "em_aberto") {
      await adminClient
        .from("cashier_tickets")
        .update({ status: "em_atendimento" })
        .eq("id", id)
        .eq("salon_id", auth.profile.salon_id);
    }

    const newTotal = await recomputeTicketTotal(adminClient, id, auth.profile.salon_id);

    return NextResponse.json({ success: true, newTotal }, { status: 201 });
  } catch (error) {
    console.error("[api/comandas/:id/items] post", error);
    return NextResponse.json({ error: "internal_error" }, { status: 500 });
  }
}

// DELETE /api/comandas/[id]/items?itemId=xxx — remove um item da comanda
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const auth = await getAuthenticatedProfile();
  if (auth.unauthorized || !auth.profile) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const itemId = new URL(request.url).searchParams.get("itemId");
  if (!itemId) return NextResponse.json({ error: "itemId obrigatório" }, { status: 400 });

  const adminClient = createServiceRoleClient();

  try {
    const { data: ticket } = await adminClient
      .from("cashier_tickets")
      .select("id, status, total_amount")
      .eq("id", id)
      .eq("salon_id", auth.profile.salon_id)
      .is("deleted_at", null)
      .maybeSingle<{ id: string; status: string; total_amount: number }>();

    if (!ticket) return NextResponse.json({ error: "not_found" }, { status: 404 });
    if (["finalizada", "cancelada"].includes(ticket.status)) {
      return NextResponse.json({ error: "comanda_locked" }, { status: 422 });
    }

    const { data: item, error: itemError } = await adminClient
      .from("cashier_ticket_items")
      .select("id, price, employee_id, executor_employee_id")
      .eq("id", itemId)
      .eq("cashier_ticket_id", id)
      .eq("salon_id", auth.profile.salon_id)
      .maybeSingle<{
        id: string;
        price: number;
        employee_id: string | null;
        executor_employee_id: string | null;
      }>();

    if (itemError) throw itemError;
    if (!item) return NextResponse.json({ error: "item_not_found" }, { status: 404 });

    // Profissional só pode remover serviço que ele mesmo executou.
    if (auth.profile.role === "professional") {
      const { data: ownEmployee } = await adminClient
        .from("employees")
        .select("id")
        .eq("user_id", auth.profile.user_id)
        .eq("salon_id", auth.profile.salon_id)
        .is("deleted_at", null)
        .maybeSingle<{ id: string }>();

      const ownId = ownEmployee?.id ?? null;
      const isOwn =
        ownId != null && (item.employee_id === ownId || item.executor_employee_id === ownId);

      if (!isOwn) {
        return NextResponse.json({ error: "forbidden_not_owner" }, { status: 403 });
      }
    }

    const { error: deleteError } = await adminClient
      .from("cashier_ticket_items")
      .delete()
      .eq("id", itemId)
      .eq("cashier_ticket_id", id)
      .eq("salon_id", auth.profile.salon_id);

    if (deleteError) throw deleteError;

    const newTotal = await recomputeTicketTotal(adminClient, id, auth.profile.salon_id);

    return NextResponse.json({ success: true, newTotal });
  } catch (error) {
    console.error("[api/comandas/:id/items] delete", error);
    return NextResponse.json({ error: "internal_error" }, { status: 500 });
  }
}
