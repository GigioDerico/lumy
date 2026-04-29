import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { createServerClient, createServiceRoleClient } from "@/lib/supabase/server";

const ALLOWED_ROLES = ["admin", "receptionist", "professional"] as const;

const CreateComandaSchema = z.object({
  customerId: z.string().uuid("customerId inválido"),
  servicePublicIds: z.array(z.coerce.number().int().min(1)).optional().default([]),
  employeePublicId: z.coerce.number().int().min(1).optional(),
  scheduledTime: z.string().datetime().optional(),
  appointmentId: z.string().uuid().optional(),
});

async function getAuthenticatedProfile() {
  const supabase = await createServerClient();
  const {
    data: { user },
    error: sessionError,
  } = await supabase.auth.getUser();

  if (sessionError || !user) {
    return { user: null, profile: null, unauthorized: true as const };
  }

  const adminClient = createServiceRoleClient();

  const { data: profile, error: profileError } = await adminClient
    .from("profiles")
    .select("role, salon_id, user_id")
    .eq("user_id", user.id)
    .maybeSingle<{ role: string; salon_id: string; user_id: string }>();

  if (profileError || !profile) {
    return { user: null, profile: null, unauthorized: true as const };
  }

  if (!(ALLOWED_ROLES as readonly string[]).includes(profile.role)) {
    return { user, profile, unauthorized: false as const, forbidden: true as const };
  }

  return { user, profile, unauthorized: false as const, forbidden: false as const };
}

export async function POST(request: NextRequest) {
  const auth = await getAuthenticatedProfile();
  if (auth.unauthorized) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  if (auth.forbidden) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }
  if (!auth.profile) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const body = (await request.json().catch(() => null)) as unknown;
  const parsed = CreateComandaSchema.safeParse(body ?? {});
  if (!parsed.success) {
    return NextResponse.json(
      { error: "validation_error", details: parsed.error.issues[0]?.message },
      { status: 400 }
    );
  }

  const { customerId, servicePublicIds, employeePublicId, scheduledTime, appointmentId } = parsed.data;
  const adminClient = createServiceRoleClient();

  try {
    // Verificar cliente
    const { data: customer } = await adminClient
      .from("customers")
      .select("id")
      .eq("id", customerId)
      .eq("salon_id", auth.profile.salon_id)
      .is("deleted_at", null)
      .maybeSingle<{ id: string }>();

    if (!customer) {
      return NextResponse.json({ error: "customer_not_found" }, { status: 404 });
    }

    // Criar comanda
    const { data: ticket, error: ticketError } = await adminClient
      .from("cashier_tickets")
      .insert({
        salon_id: auth.profile.salon_id,
        customer_id: customerId,
        appointment_id: appointmentId ?? null,
        is_paid: false,
        total_amount: 0,
        payment_method: "dinheiro",
        status: "em_aberto",
        ...(scheduledTime ? { open_time: scheduledTime } : {}),
      })
      .select("id, public_id")
      .single<{ id: string; public_id: number }>();

    if (ticketError || !ticket) {
      throw ticketError ?? new Error("failed_to_create_ticket");
    }

    // Adicionar itens somente se serviço + profissional foram informados
    if (servicePublicIds.length > 0 && employeePublicId) {
      const { data: employee } = await adminClient
        .from("employees")
        .select("id")
        .eq("public_id", employeePublicId)
        .eq("salon_id", auth.profile.salon_id)
        .is("deleted_at", null)
        .maybeSingle<{ id: string }>();

      const { data: services } = await adminClient
        .from("services")
        .select("id, price")
        .in("public_id", servicePublicIds)
        .eq("salon_id", auth.profile.salon_id)
        .is("deleted_at", null);

      if (employee && services && services.length > 0) {
        const items = services.map((s: { id: string; price: number }) => ({
          cashier_ticket_id: ticket.id,
          service_id: s.id,
          employee_id: employee.id,
          price: s.price,
          quantity: 1,
        }));

        await adminClient.from("cashier_ticket_items").insert(items);

        const total = services.reduce((sum: number, s: { price: number }) => sum + s.price, 0);
        await adminClient
          .from("cashier_tickets")
          .update({ total_amount: total })
          .eq("id", ticket.id);
      }
    }

    const cmdNumber = `CMD-${ticket.public_id.toString().padStart(4, "0")}`;

    return NextResponse.json(
      { id: ticket.id, publicId: ticket.public_id, cmdNumber },
      { status: 201 }
    );
  } catch {
    return NextResponse.json({ error: "internal_error" }, { status: 500 });
  }
}
