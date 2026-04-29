// app/api/pagamentos/route.ts
import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { createServerClient, createServiceRoleClient } from "@/lib/supabase/server";

const ALLOWED_ROLES = ["admin", "receptionist"] as const;

const FORMAS_PAGAMENTO = ["Dinheiro", "PIX", "Cartão de Crédito", "Cartão de Débito"] as const;

const ListPagamentosSchema = z.object({
  start: z.string().datetime(),
  end: z.string().datetime(),
  page: z.coerce.number().int().min(1).optional().default(1),
  pageSize: z.coerce.number().int().min(1).max(100).optional().default(20),
});

const RegistrarPagamentoSchema = z.object({
  amount: z.number().int().positive("Valor deve ser positivo (centavos)"),
  paymentMethod: z.enum(FORMAS_PAGAMENTO),
  description: z.string().optional(),
  comandaPublicId: z.number().int().positive().optional(),
});

async function getAuthenticatedProfile() {
  const supabase = await createServerClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) return { unauthorized: true as const };

  const adminClient = createServiceRoleClient();
  const { data: profile, error: profileError } = await adminClient
    .from("profiles")
    .select("role, salon_id, user_id")
    .eq("user_id", user.id)
    .maybeSingle<{ role: string; salon_id: string; user_id: string }>();

  if (profileError || !profile) return { unauthorized: true as const };
  if (!(ALLOWED_ROLES as readonly string[]).includes(profile.role)) {
    return { unauthorized: false as const, forbidden: true as const, profile };
  }
  return { unauthorized: false as const, forbidden: false as const, profile };
}

export async function GET(request: NextRequest) {
  const auth = await getAuthenticatedProfile();
  if (auth.unauthorized) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (auth.forbidden) return NextResponse.json({ error: "forbidden" }, { status: 403 });

  const { searchParams } = new URL(request.url);

  const now = new Date();
  const defaultStart = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();
  const defaultEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999).toISOString();

  const parsed = ListPagamentosSchema.safeParse({
    start: searchParams.get("start") ?? defaultStart,
    end: searchParams.get("end") ?? defaultEnd,
    page: searchParams.get("page") ?? 1,
    pageSize: searchParams.get("pageSize") ?? 20,
  });
  if (!parsed.success) {
    return NextResponse.json({ error: "validation_error" }, { status: 400 });
  }

  const { start, end, page, pageSize } = parsed.data;
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  const adminClient = createServiceRoleClient();

  // Buscar pagamentos SEM join embutido
  type PagamentoRow = {
    id: string;
    public_id: number;
    amount: number;
    payment_method: string;
    status: string;
    description: string | null;
    paid_at: string;
    cashier_ticket_id: string | null;
  };

  const { data: pagamentosData, error: pagamentosError, count } = await adminClient
    .from("payment_records")
    .select("id, public_id, amount, payment_method, status, description, paid_at, cashier_ticket_id", { count: "exact" })
    .eq("salon_id", auth.profile.salon_id)
    .gte("paid_at", start)
    .lte("paid_at", end)
    .order("paid_at", { ascending: false })
    .range(from, to)
    .returns<PagamentoRow[]>();

  if (pagamentosError) {
    console.error("[GET /api/pagamentos] payment_records error:", pagamentosError);
    return NextResponse.json({ error: "internal_error", details: pagamentosError.message }, { status: 500 });
  }

  // Join manual com cashier_tickets para obter vndNumber + customer_id
  const ticketIds = Array.from(new Set((pagamentosData ?? []).map((p) => p.cashier_ticket_id).filter(Boolean)));
  const ticketsMap = new Map<string, { public_id: number; customer_id: string | null }>();

  if (ticketIds.length > 0) {
    const { data: ticketsData, error: ticketsError } = await adminClient
      .from("cashier_tickets")
      .select("id, public_id, customer_id")
      .in("id", ticketIds)
      .returns<{ id: string; public_id: number; customer_id: string | null }[]>();

    if (ticketsError) {
      console.error("[GET /api/pagamentos] cashier_tickets error:", ticketsError);
    } else {
      for (const t of ticketsData ?? []) {
        ticketsMap.set(t.id, { public_id: t.public_id, customer_id: t.customer_id });
      }
    }
  }

  // Join manual com customers para obter nomes
  const customerIds = Array.from(new Set(
    Array.from(ticketsMap.values()).map((t) => t.customer_id).filter(Boolean)
  ));
  const customersMap = new Map<string, { name: string }>();

  if (customerIds.length > 0) {
    const { data: customersData, error: customersError } = await adminClient
      .from("customers")
      .select("id, name")
      .in("id", customerIds)
      .returns<{ id: string; name: string }[]>();

    if (customersError) {
      console.error("[GET /api/pagamentos] customers error:", customersError);
    } else {
      for (const c of customersData ?? []) {
        customersMap.set(c.id, { name: c.name });
      }
    }
  }

  const pagamentos = (pagamentosData ?? []).map((p) => {
    const ticket = p.cashier_ticket_id ? ticketsMap.get(p.cashier_ticket_id) : null;
    const customerName = ticket?.customer_id ? customersMap.get(ticket.customer_id)?.name ?? null : null;
    return {
      id: p.id,
      publicId: p.public_id,
      pagNumber: `PAG-${String(p.public_id).padStart(3, "0")}`,
      amount: p.amount,
      paymentMethod: p.payment_method,
      status: p.status,
      description: p.description,
      paidAt: p.paid_at,
      vndNumber: ticket ? `VND-${String(ticket.public_id).padStart(3, "0")}` : null,
      customerName,
    };
  });

  return NextResponse.json({ pagamentos, total: count ?? 0, page, pageSize });
}

export async function POST(request: NextRequest) {
  const auth = await getAuthenticatedProfile();
  if (auth.unauthorized) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (auth.forbidden) return NextResponse.json({ error: "forbidden" }, { status: 403 });

  const body = (await request.json().catch(() => null)) as unknown;
  const parsed = RegistrarPagamentoSchema.safeParse(body ?? {});
  if (!parsed.success) {
    return NextResponse.json(
      { error: "validation_error", details: parsed.error.issues[0]?.message },
      { status: 400 }
    );
  }

  const { amount, paymentMethod, description, comandaPublicId } = parsed.data;
  const adminClient = createServiceRoleClient();

  let cashierTicketId: string | null = null;

  if (comandaPublicId !== undefined) {
    const { data: ticket, error: ticketError } = await adminClient
      .from("cashier_tickets")
      .select("id")
      .eq("public_id", comandaPublicId)
      .eq("salon_id", auth.profile.salon_id)
      .is("deleted_at", null)
      .maybeSingle<{ id: string }>();

    if (ticketError || !ticket) {
      return NextResponse.json({ error: "comanda_not_found" }, { status: 404 });
    }
    cashierTicketId = ticket.id;
  }

  const { data, error } = await adminClient
    .from("payment_records")
    .insert({
      salon_id: auth.profile.salon_id,
      cashier_ticket_id: cashierTicketId,
      payment_method: paymentMethod,
      amount,
      status: "aprovado",
      description: description ?? null,
      paid_at: new Date().toISOString(),
      recorded_by: auth.profile.user_id,
    })
    .select("id, public_id")
    .single<{ id: string; public_id: number }>();

  if (error || !data) return NextResponse.json({ error: "internal_error", details: error?.message }, { status: 500 });

  return NextResponse.json(
    {
      id: data.id,
      publicId: data.public_id,
      pagNumber: `PAG-${String(data.public_id).padStart(3, "0")}`,
    },
    { status: 201 }
  );
}
