// app/api/vales/route.ts
import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { createServerClient, createServiceRoleClient } from "@/lib/supabase/server";

const ALLOWED_ROLES = ["admin", "receptionist"] as const;
const READ_ALLOWED_ROLES = ["admin", "receptionist", "professional"] as const;
const CREATE_ALLOWED_ROLES = ["admin", "receptionist", "professional"] as const;

const GetValesQuerySchema = z.object({
  employeePublicId: z.coerce.number().int().positive().optional(),
  status: z.enum(["open", "approved", "settled", "paid"]).optional(),
});

const CreateValeSchema = z.object({
  employeePublicId: z.number().int().positive(),
  reason: z.string().min(1, "Motivo obrigatório"),
  amount: z.number().int().positive("Valor deve ser positivo (centavos)"),
  dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida (YYYY-MM-DD)"),
  notes: z.string().optional(),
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
  return { unauthorized: false as const, forbidden: false as const, profile };
}

export async function GET(request: NextRequest) {
  try {
    const auth = await getAuthenticatedProfile();
    if (auth.unauthorized) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
    if (!(READ_ALLOWED_ROLES as readonly string[]).includes(auth.profile.role)) {
      return NextResponse.json({ error: "forbidden" }, { status: 403 });
    }

    const adminClient = createServiceRoleClient();
    const parsed = GetValesQuerySchema.safeParse(
      Object.fromEntries(request.nextUrl.searchParams.entries())
    );
    if (!parsed.success) return NextResponse.json({ error: "validation_error" }, { status: 400 });

    // 1. Buscar vales
    type ValeRow = {
      id: string;
      public_id: number;
      employee_id: string;
      amount: number;
      status: string;
      reason: string | null;
      due_date: string | null;
      settlement_type: string | null;
      settled_at: string | null;
      requested_at: string;
    };

    let employeeId: string | null = null;
    if (parsed.data.employeePublicId !== undefined) {
      let employeeQuery = adminClient
        .from("employees")
        .select("id, user_id")
        .eq("salon_id", auth.profile.salon_id)
        .eq("public_id", parsed.data.employeePublicId)
        .is("deleted_at", null);

      if (auth.profile.role === "professional") {
        employeeQuery = employeeQuery.eq("user_id", auth.profile.user_id);
      }

      const { data: employee } = await employeeQuery.maybeSingle<{ id: string; user_id: string }>();
      if (!employee) return NextResponse.json({ error: "forbidden" }, { status: 403 });
      employeeId = employee.id;
    } else if (auth.profile.role === "professional") {
      return NextResponse.json({ error: "forbidden" }, { status: 403 });
    }

    let valesQuery = adminClient
      .from("employee_advances")
      .select("id, public_id, employee_id, amount, status, reason, due_date, settlement_type, settled_at, requested_at")
      .eq("salon_id", auth.profile.salon_id)
      .order("requested_at", { ascending: false })
      .limit(50);

    if (employeeId) {
      valesQuery = valesQuery.eq("employee_id", employeeId);
    }

    if (parsed.data.status) {
      if (parsed.data.status === "open") {
        valesQuery = valesQuery.in("status", ["pending", "approved"]);
      } else {
        valesQuery = valesQuery.eq("status", parsed.data.status);
      }
    }

    const { data: valesData, error: valesError } = await valesQuery.returns<ValeRow[]>();

    if (valesError) {
      console.error("[GET /api/vales] employee_advances error:", valesError);
      return NextResponse.json(
        { error: "employee_advances_query_failed", details: valesError.message, code: valesError.code, hint: valesError.hint },
        { status: 500 }
      );
    }

    // 2. Buscar employees relacionados (join manual — evita erro 500 do PostgREST embutido)
    const employeeIds = Array.from(new Set((valesData ?? []).map((v) => v.employee_id)));
    const employeesMap = new Map<string, { public_id: number; name: string }>();

    if (employeeIds.length > 0) {
      const { data: employeesData, error: employeesError } = await adminClient
        .from("employees")
        .select("id, public_id, name")
        .in("id", employeeIds)
        .returns<{ id: string; public_id: number; name: string }[]>();

      if (employeesError) {
        console.error("[GET /api/vales] employees error:", employeesError);
        // Continua sem employee names em vez de falhar completamente
      } else {
        for (const emp of employeesData ?? []) {
          employeesMap.set(emp.id, { public_id: emp.public_id, name: emp.name });
        }
      }
    }

    const vales = (valesData ?? []).map((v) => {
      const emp = employeesMap.get(v.employee_id);
      return {
        id: v.id,
        publicId: v.public_id,
        vleNumber: `VLE-${String(v.public_id).padStart(3, "0")}`,
        amount: v.amount,
        status: v.status,
        reason: v.reason,
        dueDate: v.due_date,
        settlementType: v.settlement_type,
        settledAt: v.settled_at,
        requestedAt: v.requested_at,
        employeeName: emp?.name ?? null,
        employeePublicId: emp?.public_id ?? null,
      };
    });

    return NextResponse.json({ vales });
  } catch (err) {
    console.error("[GET /api/vales] UNCAUGHT EXCEPTION:", err);
    const message = err instanceof Error ? err.message : "unknown_error";
    return NextResponse.json({ error: "internal_error", details: message }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await getAuthenticatedProfile();
    if (auth.unauthorized) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
    if (!(CREATE_ALLOWED_ROLES as readonly string[]).includes(auth.profile.role)) {
      return NextResponse.json({ error: "forbidden" }, { status: 403 });
    }

    const body = (await request.json().catch(() => null)) as unknown;
    const parsed = CreateValeSchema.safeParse(body ?? {});
    if (!parsed.success) {
      return NextResponse.json(
        { error: "validation_error", details: parsed.error.issues[0]?.message },
        { status: 400 }
      );
    }

    const { employeePublicId, reason, amount, dueDate, notes } = parsed.data;
    const adminClient = createServiceRoleClient();
    const isProfessional = auth.profile.role === "professional";

    let employeeQuery = adminClient
      .from("employees")
      .select("id")
      .eq("public_id", employeePublicId)
      .eq("salon_id", auth.profile.salon_id)
      .is("deleted_at", null);

    if (isProfessional) {
      employeeQuery = employeeQuery.eq("user_id", auth.profile.user_id);
    }

    const { data: employee, error: empError } = await employeeQuery.maybeSingle<{ id: string }>();

    if (empError || !employee) {
      return NextResponse.json({ error: "employee_not_found" }, { status: 404 });
    }

    const now = new Date().toISOString();
    const isPending = isProfessional;

    const insertPayload: Record<string, unknown> = {
      salon_id: auth.profile.salon_id,
      employee_id: employee.id,
      amount,
      status: isPending ? "pending" : "approved",
      reason,
      description: notes ?? null,
      due_date: dueDate,
      requested_by: auth.profile.user_id,
      requested_at: now,
    };

    if (!isPending) {
      insertPayload.approved_by = auth.profile.user_id;
      insertPayload.approved_at = now;
    }

    const { data, error } = await adminClient
      .from("employee_advances")
      .insert(insertPayload)
      .select("id, public_id")
      .single<{ id: string; public_id: number }>();

    if (error || !data) return NextResponse.json({ error: "internal_error", details: error?.message }, { status: 500 });

    return NextResponse.json(
      { id: data.id, publicId: data.public_id, vleNumber: `VLE-${String(data.public_id).padStart(3, "0")}`, status: insertPayload.status },
      { status: 201 }
    );
  } catch (err) {
    console.error("[POST /api/vales] UNCAUGHT EXCEPTION:", err);
    const message = err instanceof Error ? err.message : "unknown_error";
    return NextResponse.json({ error: "internal_error", details: message }, { status: 500 });
  }
}
