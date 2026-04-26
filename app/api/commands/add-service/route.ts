import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { createServerClient, createServiceRoleClient } from "@/lib/supabase/server";
import type { AddServiceResponse } from "@/features/commands/types";

const ALLOWED_ROLES = ["admin", "receptionist", "professional"] as const;

const BodySchema = z
  .object({
    customer_id: z.string().uuid("customer_id inválido"),
    service_id: z.string().uuid("service_id inválido").optional(),
    service_public_id: z.coerce.number().int().min(1, "service_public_id inválido").optional(),
    employee_public_id: z.coerce.number().int().min(1, "employee_public_id inválido").optional(),
    price: z.number().min(0, "price não pode ser negativo").finite("price inválido"),
  })
  .refine((body) => Boolean(body.service_id || body.service_public_id), {
    message: "service_id ou service_public_id é obrigatório",
    path: ["service_id"],
  });

type ProfileRow = { role: string; salon_id: string; is_active: boolean };
type EmployeeRow = { id: string };
type ServiceRow = { id: string };

type AddServiceRpcOkData = {
  id: string;
  comanda_id: string;
  service_id: string;
  employee_id: string;
  price_cents: number;
  created_at: string;
  comanda_updated: {
    id: string;
    total_amount_cents: number;
    items_count: number;
  };
};

type AddServiceRpcResult =
  | { status: "ok"; data: AddServiceRpcOkData }
  | { status: "invalid_price" }
  | { status: "customer_not_found" }
  | { status: "service_not_found" }
  | { status: "employee_not_found" };

export async function POST(request: NextRequest) {
  const supabase = await createServerClient();
  const {
    data: { user },
    error: sessionError,
  } = await supabase.auth.getUser();
  if (sessionError || !user) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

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

  const adminClient = createServiceRoleClient();
  const { data: profile } = await adminClient
    .from("profiles")
    .select("role, salon_id, is_active")
    .eq("user_id", user.id)
    .maybeSingle<ProfileRow>();

  if (!profile || !profile.is_active) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  if (!(ALLOWED_ROLES as readonly string[]).includes(profile.role)) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  try {
    let serviceQuery = adminClient
      .from("services")
      .select("id")
      .eq("salon_id", profile.salon_id)
      .is("deleted_at", null);

    serviceQuery = params.service_id
      ? serviceQuery.eq("id", params.service_id)
      : serviceQuery.eq("public_id", params.service_public_id ?? -1);

    const { data: service, error: serviceError } = await serviceQuery.maybeSingle<ServiceRow>();
    if (serviceError) throw serviceError;
    if (!service) {
      return NextResponse.json({ error: "service_not_found" }, { status: 404 });
    }

    let employeeId: string | null = null;

    if (profile.role === "professional") {
      const { data: employee, error: employeeError } = await adminClient
        .from("employees")
        .select("id")
        .eq("user_id", user.id)
        .eq("salon_id", profile.salon_id)
        .is("deleted_at", null)
        .maybeSingle<EmployeeRow>();

      if (employeeError) throw employeeError;
      if (!employee) {
        return NextResponse.json({ error: "employee_not_found" }, { status: 404 });
      }

      employeeId = employee.id;
    } else {
      if (!params.employee_public_id) {
        return NextResponse.json(
          { error: "validation_error", details: "employee_public_id é obrigatório" },
          { status: 400 }
        );
      }

      const { data: employee, error: employeeError } = await adminClient
        .from("employees")
        .select("id")
        .eq("public_id", params.employee_public_id)
        .eq("salon_id", profile.salon_id)
        .is("deleted_at", null)
        .maybeSingle<EmployeeRow>();

      if (employeeError) throw employeeError;
      if (!employee) {
        return NextResponse.json({ error: "employee_not_found" }, { status: 404 });
      }

      employeeId = employee.id;
    }

    const { data: rpcData, error: rpcError } = await adminClient.rpc(
      "add_service_to_cashier_ticket",
      {
        p_salon_id: profile.salon_id,
        p_user_id: user.id,
        p_customer_id: params.customer_id,
        p_service_id: service.id,
        p_employee_id: employeeId,
        p_price: Math.round(params.price * 100),
      }
    );

    if (rpcError) throw rpcError;

    const result = rpcData as AddServiceRpcResult | null;
    if (!result) {
      return NextResponse.json({ error: "internal_error" }, { status: 500 });
    }

    switch (result.status) {
      case "ok": {
        const response: AddServiceResponse = {
          id: result.data.id,
          comanda_id: result.data.comanda_id,
          service_id: result.data.service_id,
          employee_id: result.data.employee_id,
          price: result.data.price_cents / 100,
          created_at: result.data.created_at,
          comanda_updated: {
            id: result.data.comanda_updated.id,
            total_amount: result.data.comanda_updated.total_amount_cents / 100,
            items_count: result.data.comanda_updated.items_count,
          },
        };

        return NextResponse.json(response, { status: 201 });
      }
      case "invalid_price":
        return NextResponse.json(
          { error: "validation_error", details: "price não pode ser negativo" },
          { status: 400 }
        );
      case "customer_not_found":
        return NextResponse.json({ error: "customer_not_found" }, { status: 404 });
      case "service_not_found":
        return NextResponse.json({ error: "service_not_found" }, { status: 404 });
      case "employee_not_found":
        return NextResponse.json({ error: "employee_not_found" }, { status: 404 });
      default:
        return NextResponse.json({ error: "internal_error" }, { status: 500 });
    }
  } catch {
    return NextResponse.json({ error: "internal_error" }, { status: 500 });
  }
}
