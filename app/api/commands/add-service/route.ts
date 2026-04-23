import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { createServerClient, createServiceRoleClient } from "@/lib/supabase/server";
import type { AddServiceResponse } from "@/features/commands/types";

const ALLOWED_ROLES = ["admin", "receptionist", "professional"] as const;

const BodySchema = z.object({
  customer_id: z.string().uuid("customer_id inválido"),
  service_id: z.string().uuid("service_id inválido").optional(),
  service_public_id: z.coerce.number().int().min(1, "service_public_id inválido").optional(),
  price: z.number().min(0, "price não pode ser negativo").optional(),
}).refine(
  (body) => Boolean(body.service_id || body.service_public_id),
  {
    message: "service_id ou service_public_id é obrigatório",
    path: ["service_id"],
  }
);

type ProfileRow = { role: string; salon_id: string };
type EmployeeRow = { id: string };
type TicketRow = { id: string; total_amount: number };
type ItemRow = { id: string; created_at: string };

export async function POST(request: NextRequest) {
  // 1. Auth
  const supabase = await createServerClient();
  const {
    data: { user },
    error: sessionError,
  } = await supabase.auth.getUser();
  if (sessionError || !user) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  // 2. Parse body
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "validation_error", details: "body inválido" }, { status: 400 });
  }
  const parsed = BodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "validation_error", details: parsed.error.issues[0]?.message },
      { status: 400 }
    );
  }
  const params = parsed.data;

  // 3. Profile
  const adminClient = createServiceRoleClient();
  const { data: profile } = await adminClient
    .from("profiles")
    .select("role, salon_id")
    .eq("user_id", user.id)
    .maybeSingle<ProfileRow>();
  if (!profile) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  if (!(ALLOWED_ROLES as readonly string[]).includes(profile.role)) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  try {
    // 4. Buscar employee do usuário autenticado (null para admin/receptionist sem registro)
    const { data: employee } = await adminClient
      .from("employees")
      .select("id")
      .eq("user_id", user.id)
      .eq("salon_id", profile.salon_id)
      .is("deleted_at", null)
      .maybeSingle<EmployeeRow>();
    const employeeId = employee?.id ?? null;

    // 5. Validar customer pertence ao salão
    const { data: customer } = await adminClient
      .from("customers")
      .select("id")
      .eq("id", params.customer_id)
      .eq("salon_id", profile.salon_id)
      .is("deleted_at", null)
      .maybeSingle<{ id: string }>();
    if (!customer) {
      return NextResponse.json({ error: "customer_not_found" }, { status: 404 });
    }

    // 6. Validar service pertence ao salão
    let serviceQuery = adminClient
      .from("services")
      .select("id, price")
      .eq("salon_id", profile.salon_id)
      .is("deleted_at", null);

    serviceQuery = params.service_id
      ? serviceQuery.eq("id", params.service_id)
      : serviceQuery.eq("public_id", params.service_public_id ?? -1);

    const { data: service } = await serviceQuery.maybeSingle<{ id: string; price: number }>();
    if (!service) {
      return NextResponse.json({ error: "service_not_found" }, { status: 404 });
    }

    // 7. Find-or-create comanda aberta
    const { data: existingTicket } = await adminClient
      .from("cashier_tickets")
      .select("id, total_amount")
      .eq("customer_id", params.customer_id)
      .eq("salon_id", profile.salon_id)
      .eq("is_paid", false)
      .is("deleted_at", null)
      .order("open_time", { ascending: false })
      .limit(1)
      .maybeSingle<TicketRow>();

    let ticket: TicketRow;
    if (existingTicket) {
      ticket = existingTicket;
    } else {
      const { data: newTicket, error: createError } = await adminClient
        .from("cashier_tickets")
        .insert({
          salon_id: profile.salon_id,
          customer_id: params.customer_id,
          is_paid: false,
          total_amount: 0,
          payment_method: "dinheiro",
        })
        .select("id, total_amount")
        .single<TicketRow>();
      if (createError || !newTicket) throw createError ?? new Error("failed to create ticket");
      ticket = newTicket;
    }

    const totalBefore = ticket.total_amount;

    // 8. Converter preço para centavos
    const priceCentavos =
      params.price !== undefined ? Math.round(params.price * 100) : Number(service.price);

    // 9. INSERT item
    const { data: item, error: itemError } = await adminClient
      .from("cashier_ticket_items")
      .insert({
        cashier_ticket_id: ticket.id,
        salon_id: profile.salon_id,
        service_id: service.id,
        employee_id: employeeId,
        price: priceCentavos,
      })
      .select("id, created_at")
      .single<ItemRow>();
    if (itemError || !item) throw itemError ?? new Error("failed to insert item");

    // 10. UPDATE total da comanda
    const { data: updatedTicket, error: updateError } = await adminClient
      .from("cashier_tickets")
      .update({ total_amount: totalBefore + priceCentavos })
      .eq("id", ticket.id)
      .select("id, total_amount")
      .single<TicketRow>();
    if (updateError || !updatedTicket) throw updateError ?? new Error("failed to update ticket");

    // 11. COUNT itens
    const { count: itemsCount } = await adminClient
      .from("cashier_ticket_items")
      .select("id", { count: "exact", head: true })
      .eq("cashier_ticket_id", ticket.id)
      .is("deleted_at", null);

    // 12. Audit log
    await adminClient.from("financial_audit_log").insert({
      salon_id: profile.salon_id,
      user_id: user.id,
      action: "add_service",
      entity_type: "cashier_ticket_item",
      entity_id: item.id,
      amount_before: totalBefore,
      amount_after: updatedTicket.total_amount,
    });

    // 13. Retornar 201
    const response: AddServiceResponse = {
      id: item.id,
      comanda_id: ticket.id,
      service_id: service.id,
      employee_id: employeeId,
      price: priceCentavos / 100,
      created_at: item.created_at,
      comanda_updated: {
        id: updatedTicket.id,
        total_amount: updatedTicket.total_amount / 100,
        items_count: itemsCount ?? 0,
      },
    };

    return NextResponse.json(response, { status: 201 });
  } catch {
    return NextResponse.json({ error: "internal_error" }, { status: 500 });
  }
}
