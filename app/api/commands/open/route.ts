import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { createServerClient, createServiceRoleClient } from "@/lib/supabase/server";
import type {
  OpenCommand,
  OpenCommandResponse,
  OpenCommandsResponse,
} from "@/features/commands/types";

const ALLOWED_ROLES = ["admin", "receptionist"] as const;

const OpenCommandBodySchema = z.object({
  customer_id: z.string().uuid("customer_id inválido"),
});

type RawRow = {
  id: string;
  open_time: string;
  total_amount: number;
  status: string;
  customers: { id: string; name: string; phone: string | null } | null;
  cashier_ticket_items: { id: string; deleted_at: string | null }[];
};

type OpenCommandTicketRow = {
  id: string;
  customer_id: string;
  open_time: string;
  total_amount: number;
};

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
    .select("role, salon_id")
    .eq("user_id", user.id)
    .maybeSingle<{ role: string; salon_id: string }>();

  if (profileError || !profile) {
    return { user: null, profile: null, unauthorized: true as const };
  }

  if (!(ALLOWED_ROLES as readonly string[]).includes(profile.role)) {
    return { user, profile, unauthorized: false as const, forbidden: true as const };
  }

  return { user, profile, unauthorized: false as const, forbidden: false as const };
}

export async function GET() {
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

  const adminClient = createServiceRoleClient();

  try {
    // Início do dia de hoje no fuso de São Paulo (UTC-3)
    const nowSP = new Date(Date.now() - 3 * 60 * 60 * 1000);
    const todaySP = nowSP.toISOString().slice(0, 10); // YYYY-MM-DD
    const todayStartUTC = new Date(`${todaySP}T03:00:00.000Z`).toISOString(); // meia-noite SP = 03:00 UTC

    const { data, error: queryError } = await adminClient
      .from("cashier_tickets")
      .select(
        `
        id,
        open_time,
        total_amount,
        status,
        customers!customer_id ( id, name, phone ),
        cashier_ticket_items!cashier_ticket_id ( id, deleted_at )
      `
      )
      .eq("salon_id", auth.profile.salon_id)
      .is("deleted_at", null)
      .gte("open_time", todayStartUTC)
      .order("open_time", { ascending: false });

    if (queryError) throw queryError;

    const open_commands: OpenCommand[] = ((data as unknown as RawRow[]) ?? [])
      .filter((row) => {
        const effectiveStatus = row.status ?? "em_aberto";
        return effectiveStatus !== "finalizada" && effectiveStatus !== "cancelada";
      })
      .map((row) => ({
        id: row.id,
        open_time: row.open_time,
        total_amount: row.total_amount / 100,
        customer: row.customers ?? null,
        items_count: row.cashier_ticket_items.filter((item) => item.deleted_at === null).length,
        status: row.status ?? "em_aberto",
      }));

    const response: OpenCommandsResponse = {
      count: open_commands.length,
      open_commands,
    };

    return NextResponse.json(response);
  } catch {
    return NextResponse.json({ error: "internal_error" }, { status: 500 });
  }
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
  const parsedBody = OpenCommandBodySchema.safeParse(body ?? {});
  if (!parsedBody.success) {
    return NextResponse.json(
      { error: "validation_error", details: parsedBody.error.issues[0]?.message },
      { status: 400 }
    );
  }

  const adminClient = createServiceRoleClient();

  try {
    const { data: customer } = await adminClient
      .from("customers")
      .select("id")
      .eq("id", parsedBody.data.customer_id)
      .eq("salon_id", auth.profile.salon_id)
      .is("deleted_at", null)
      .maybeSingle<{ id: string }>();

    if (!customer) {
      return NextResponse.json({ error: "customer_not_found" }, { status: 404 });
    }

    // Check for duplicate active command for this customer
    const { data: existingActiveCommand } = await adminClient
      .from("cashier_tickets")
      .select("id, public_id, status, open_time")
      .eq("customer_id", parsedBody.data.customer_id)
      .eq("salon_id", auth.profile.salon_id)
      .is("deleted_at", null)
      .order("open_time", { ascending: false })
      .limit(1)
      .maybeSingle();

    const effectiveStatus = existingActiveCommand?.status ?? "em_aberto";
    if (existingActiveCommand && effectiveStatus !== "finalizada" && effectiveStatus !== "cancelada") {
      return NextResponse.json(
        {
          error: "duplicate_command",
          message: "Cliente já possui uma comanda em aberto",
          existing_command_id: existingActiveCommand.id,
          existing_command_public_id: existingActiveCommand.public_id,
        },
        { status: 409 }
      );
    }

    const { data: createdTicket, error: createTicketError } = await adminClient
      .from("cashier_tickets")
      .insert({
        salon_id: auth.profile.salon_id,
        customer_id: parsedBody.data.customer_id,
        is_paid: false,
        total_amount: 0,
        payment_method: "dinheiro",
        status: "em_aberto",
      })
      .select("id, customer_id, open_time, total_amount")
      .single<OpenCommandTicketRow>();

    if (createTicketError) {
      throw createTicketError;
    }

    if (!createdTicket) {
      return NextResponse.json({ error: "internal_error" }, { status: 500 });
    }

    const response: OpenCommandResponse = {
      id: createdTicket.id,
      customer_id: createdTicket.customer_id,
      open_time: createdTicket.open_time,
      total_amount: Number(createdTicket.total_amount) / 100,
    };

    return NextResponse.json(response, { status: 201 });
  } catch {
    return NextResponse.json({ error: "internal_error" }, { status: 500 });
  }
}
