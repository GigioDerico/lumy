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

    const updates: Record<string, unknown> = {};
    if (parsed.data.customerId) updates.customer_id = parsed.data.customerId;

    if (Object.keys(updates).length > 0) {
      await adminClient.from("cashier_tickets").update(updates).eq("id", id);
    }

    // Atualizar itens se serviços fornecidos
    if (parsed.data.servicePublicIds && parsed.data.employeePublicId) {
      const { data: employee } = await adminClient
        .from("employees")
        .select("id")
        .eq("public_id", parsed.data.employeePublicId)
        .eq("salon_id", auth.profile.salon_id)
        .maybeSingle<{ id: string }>();

      const { data: services } = await adminClient
        .from("services")
        .select("id, price")
        .in("public_id", parsed.data.servicePublicIds)
        .eq("salon_id", auth.profile.salon_id);

      if (employee && services && services.length > 0) {
        // Remover itens existentes
        await adminClient
          .from("cashier_ticket_items")
          .delete()
          .eq("cashier_ticket_id", id);

        // Inserir novos
        const items = services.map((s: { id: string; price: number }) => ({
          cashier_ticket_id: id,
          service_id: s.id,
          employee_id: employee.id,
          executor_employee_id: employee.id,
          price: s.price,
          quantity: 1,
        }));
        await adminClient.from("cashier_ticket_items").insert(items);

        const total = services.reduce((sum: number, s: { price: number }) => sum + s.price, 0);
        await adminClient.from("cashier_tickets").update({ total_amount: total }).eq("id", id);
      }
    }

    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: "internal_error" }, { status: 500 });
  }
}
