import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { createServerClient, createServiceRoleClient } from "@/lib/supabase/server";
import type { CommandDetailsResponse } from "@/features/commands/types";

const ALLOWED_ROLES = ["admin", "receptionist"] as const;

const ParamsSchema = z.object({
  id: z.string().uuid("id da comanda inválido"),
});

type CommandProfileRow = {
  role: string;
  salon_id: string;
};

type CommandRow = {
  id: string;
  public_id: number;
  customer_id: string | null;
  open_time: string;
  total_amount: number;
  is_paid: boolean;
  customers: {
    name: string;
    phone: string | null;
    email: string | null;
  } | null;
};

type ServiceEmbed = { id: string; name: string };
type EmployeeEmbed = { id: string; name: string };

type CommandItemRow = {
  id: string;
  price: number | null;
  service_id: string | null;
  services: ServiceEmbed | ServiceEmbed[] | null;
  employees: EmployeeEmbed | EmployeeEmbed[] | null;
};

async function getAuthenticatedProfile() {
  const supabase = await createServerClient();
  const {
    data: { user },
    error: sessionError,
  } = await supabase.auth.getUser();

  if (sessionError || !user) {
    return { profile: null, unauthorized: true as const, forbidden: false as const };
  }

  const adminClient = createServiceRoleClient();
  const { data: profile, error: profileError } = await adminClient
    .from("profiles")
    .select("role, salon_id")
    .eq("user_id", user.id)
    .maybeSingle<CommandProfileRow>();

  if (profileError || !profile) {
    return { profile: null, unauthorized: true as const, forbidden: false as const };
  }

  if (!(ALLOWED_ROLES as readonly string[]).includes(profile.role)) {
    return { profile, unauthorized: false as const, forbidden: true as const };
  }

  return { profile, unauthorized: false as const, forbidden: false as const };
}

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const parsedParams = ParamsSchema.safeParse(await params);
  if (!parsedParams.success) {
    return NextResponse.json(
      { error: "validation_error", details: "id da comanda inválido" },
      { status: 400 }
    );
  }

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
  const commandId = parsedParams.data.id;

  try {
    const { data: command, error: commandError } = await adminClient
      .from("cashier_tickets")
      .select(
        `
        id,
        public_id,
        customer_id,
        open_time,
        total_amount,
        is_paid,
        customers!customer_id ( name, phone, email )
      `
      )
      .eq("id", commandId)
      .eq("salon_id", auth.profile.salon_id)
      .is("deleted_at", null)
      .maybeSingle<CommandRow>();

    if (commandError) throw commandError;
    if (!command) {
      return NextResponse.json({ error: "not_found" }, { status: 404 });
    }

    const { data: rawItems, error: itemsError } = await adminClient
      .from("cashier_ticket_items")
      .select(
        `
        id,
        price,
        service_id,
        services!service_id ( id, name ),
        employees!employee_id ( id, name )
      `
      )
      .eq("cashier_ticket_id", commandId)
      .is("deleted_at", null)
      .order("created_at", { ascending: true });

    if (itemsError) throw itemsError;

    const items = ((rawItems as CommandItemRow[] | null) ?? []).map((item) => {
      // Embeds do PostgREST podem vir como objeto (to-one) ou array — normalizar.
      const service = Array.isArray(item.services) ? item.services[0] ?? null : item.services ?? null;
      const employee = Array.isArray(item.employees) ? item.employees[0] ?? null : item.employees ?? null;

      return {
        id: item.id,
        service: {
          id: service?.id ?? item.service_id ?? "",
          name: service?.name ?? "Serviço removido",
        },
        employee: employee
          ? {
              id: employee.id,
              name: employee.name,
            }
          : null,
        price: Number(item.price ?? 0) / 100,
        quantity: 1,
      };
    });

    const response: CommandDetailsResponse = {
      id: command.id,
      public_id: command.public_id,
      customer_id: command.customer_id,
      customer: command.customers
        ? {
            name: command.customers.name,
            phone: command.customers.phone,
            email: command.customers.email,
          }
        : null,
      open_time: command.open_time,
      total_amount: Number(command.total_amount) / 100,
      items,
      is_paid: command.is_paid,
    };

    return NextResponse.json(response, { status: 200 });
  } catch {
    return NextResponse.json({ error: "internal_error" }, { status: 500 });
  }
}
