// app/api/vales/route.ts
import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { createServerClient, createServiceRoleClient } from "@/lib/supabase/server";

const ALLOWED_ROLES = ["admin", "receptionist"] as const;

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
  if (!(ALLOWED_ROLES as readonly string[]).includes(profile.role)) {
    return { unauthorized: false as const, forbidden: true as const, profile };
  }
  return { unauthorized: false as const, forbidden: false as const, profile };
}

export async function GET(_request: NextRequest) {
  const auth = await getAuthenticatedProfile();
  if (auth.unauthorized) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (auth.forbidden) return NextResponse.json({ error: "forbidden" }, { status: 403 });

  const adminClient = createServiceRoleClient();

  type ValeRow = {
    id: string;
    public_id: number;
    amount: number;
    status: string;
    reason: string | null;
    due_date: string | null;
    settlement_type: string | null;
    settled_at: string | null;
    requested_at: string;
    employees: { public_id: number; name: string } | null;
  };

  const { data, error } = await adminClient
    .from("employee_advances")
    .select("id, public_id, amount, status, reason, due_date, settlement_type, settled_at, requested_at, employees(public_id, name)")
    .eq("salon_id", auth.profile.salon_id)
    .order("requested_at", { ascending: false })
    .limit(50)
    .returns<ValeRow[]>();

  if (error) return NextResponse.json({ error: "internal_error" }, { status: 500 });

  const vales = (data ?? []).map((v) => ({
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
    employeeName: v.employees?.name ?? null,
    employeePublicId: v.employees?.public_id ?? null,
  }));

  return NextResponse.json({ vales });
}

export async function POST(request: NextRequest) {
  const auth = await getAuthenticatedProfile();
  if (auth.unauthorized) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (auth.forbidden) return NextResponse.json({ error: "forbidden" }, { status: 403 });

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

  const { data: employee, error: empError } = await adminClient
    .from("employees")
    .select("id")
    .eq("public_id", employeePublicId)
    .eq("salon_id", auth.profile.salon_id)
    .is("deleted_at", null)
    .maybeSingle<{ id: string }>();

  if (empError || !employee) {
    return NextResponse.json({ error: "employee_not_found" }, { status: 404 });
  }

  const { data, error } = await adminClient
    .from("employee_advances")
    .insert({
      salon_id: auth.profile.salon_id,
      employee_id: employee.id,
      amount,
      status: "approved",
      reason,
      description: notes ?? null,
      due_date: dueDate,
      requested_by: auth.profile.user_id,
      approved_by: auth.profile.user_id,
      requested_at: new Date().toISOString(),
      approved_at: new Date().toISOString(),
    })
    .select("id, public_id")
    .single<{ id: string; public_id: number }>();

  if (error || !data) return NextResponse.json({ error: "internal_error" }, { status: 500 });

  return NextResponse.json(
    { id: data.id, publicId: data.public_id, vleNumber: `VLE-${String(data.public_id).padStart(3, "0")}` },
    { status: 201 }
  );
}
