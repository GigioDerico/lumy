import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import type {
  CreateEmployeePayload,
  CreatedEmployee,
  Employee,
  EmployeesResponse,
} from "@/features/employees/types";
import { createServerClient, createServiceRoleClient } from "@/lib/supabase/server";

const QuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().default(""),
});

const CreateEmployeeSchema = z.object({
  name: z
    .string()
    .min(3, "nome deve ter ao menos 3 caracteres")
    .max(255)
    .transform((value) => value.trim()),
  email: z.string().email("e-mail inválido").optional(),
  phone: z
    .string()
    .regex(/^\(?[1-9]{2}\)?\s?[2-9]\d{3,4}-?\d{4}$/, "telefone inválido")
    .optional(),
  user_id: z.number().int().min(1).optional(),
});

type ProfileRow = {
  role: string;
  salon_id: string;
  is_active: boolean;
};

type RawEmployee = {
  id: number | null;
  name: string;
  email: string | null;
  phone: string | null;
  total_services: number;
  total_commissions: number;
  created_at: string;
};

type RpcResult = {
  employees: RawEmployee[];
  total_count: number;
};

type ProfileLookupRow = {
  user_id: string;
};

type ExistingEmployeeRow = {
  id: string;
};

type CreatedEmployeeRow = {
  public_id: number;
  name: string;
  email: string | null;
  phone: string | null;
  created_at: string;
};

export async function POST(request: NextRequest) {
  const supabase = await createServerClient();
  const {
    data: { user },
    error: sessionError,
  } = await supabase.auth.getUser();

  if (sessionError || !user) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const rawBody = (await request.json().catch(() => null)) as unknown;
  const parsed = CreateEmployeeSchema.safeParse(rawBody ?? {});
  if (!parsed.success) {
    return NextResponse.json(
      { error: "validation_error", details: parsed.error.issues[0]?.message },
      { status: 400 }
    );
  }

  const payload: CreateEmployeePayload = parsed.data;
  const adminClient = createServiceRoleClient();

  const { data: profile, error: profileError } = await adminClient
    .from("profiles")
    .select("role, salon_id, is_active")
    .eq("user_id", user.id)
    .maybeSingle<ProfileRow>();

  if (profileError || !profile || !profile.is_active) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  if (profile.role !== "admin") {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  if (payload.email) {
    const { data: existingByEmail, error: duplicateEmailError } = await adminClient
      .from("employees")
      .select("id")
      .eq("salon_id", profile.salon_id)
      .eq("email", payload.email)
      .is("deleted_at", null)
      .maybeSingle<ExistingEmployeeRow>();

    if (duplicateEmailError) {
      return NextResponse.json({ error: "internal_error" }, { status: 500 });
    }

    if (existingByEmail) {
      return NextResponse.json({ error: "duplicate_email" }, { status: 409 });
    }
  }

  let resolvedUserId: string | null = null;
  if (payload.user_id !== undefined) {
    const { data: linkedProfile, error: linkedProfileError } = await adminClient
      .from("profiles")
      .select("user_id")
      .eq("public_id", payload.user_id)
      .maybeSingle<ProfileLookupRow>();

    if (linkedProfileError) {
      return NextResponse.json({ error: "internal_error" }, { status: 500 });
    }

    if (!linkedProfile) {
      return NextResponse.json({ error: "user_not_found" }, { status: 422 });
    }

    const { data: existingByUser, error: duplicateUserError } = await adminClient
      .from("employees")
      .select("id")
      .eq("user_id", linkedProfile.user_id)
      .is("deleted_at", null)
      .maybeSingle<ExistingEmployeeRow>();

    if (duplicateUserError) {
      return NextResponse.json({ error: "internal_error" }, { status: 500 });
    }

    if (existingByUser) {
      return NextResponse.json({ error: "duplicate_user" }, { status: 409 });
    }

    resolvedUserId = linkedProfile.user_id;
  }

  try {
    const { data: createdEmployee, error: insertError } = await adminClient
      .from("employees")
      .insert({
        salon_id: profile.salon_id,
        name: payload.name,
        email: payload.email ?? null,
        phone: payload.phone ?? null,
        user_id: resolvedUserId,
      })
      .select("public_id, name, email, phone, created_at")
      .maybeSingle<CreatedEmployeeRow>();

    if (insertError) {
      if (insertError.code === "23505" && insertError.message.includes("employees_user_id_unique_idx")) {
        return NextResponse.json({ error: "duplicate_user" }, { status: 409 });
      }

      throw insertError;
    }

    if (!createdEmployee) {
      throw new Error("missing_created_employee");
    }

    const response: CreatedEmployee = {
      id: Number(createdEmployee.public_id),
      name: createdEmployee.name,
      email: createdEmployee.email ?? null,
      phone: createdEmployee.phone ?? null,
      created_at: createdEmployee.created_at,
    };

    return NextResponse.json(response, { status: 201 });
  } catch {
    return NextResponse.json({ error: "internal_error" }, { status: 500 });
  }
}

export async function GET(request: NextRequest) {
  const supabase = await createServerClient();
  const {
    data: { user },
    error: sessionError,
  } = await supabase.auth.getUser();

  if (sessionError || !user) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const parsed = QuerySchema.safeParse(
    Object.fromEntries(request.nextUrl.searchParams.entries())
  );

  if (!parsed.success) {
    return NextResponse.json(
      { error: "invalid_params", details: parsed.error.issues[0]?.message },
      { status: 400 }
    );
  }

  const { page, limit, search } = parsed.data;
  const adminClient = createServiceRoleClient();

  const { data: profile, error: profileError } = await adminClient
    .from("profiles")
    .select("role, salon_id, is_active")
    .eq("user_id", user.id)
    .maybeSingle<ProfileRow>();

  if (profileError || !profile || !profile.is_active) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  if (profile.role !== "admin") {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  try {
    const { data, error: rpcError } = await adminClient.rpc("get_employees_list", {
      p_salon_id: profile.salon_id,
      p_search: search,
      p_limit: limit,
      p_offset: (page - 1) * limit,
    });

    if (rpcError) throw rpcError;

    const result = data as unknown as RpcResult;
    const total = Number(result.total_count);

    const employees: Employee[] = (result.employees ?? []).map((row) => ({
      id: Number(row.id),
      name: row.name,
      email: row.email ?? null,
      phone: row.phone ?? null,
      total_services: Number(row.total_services),
      total_commissions: Number(row.total_commissions) / 100,
      created_at: row.created_at,
    }));

    const response: EmployeesResponse = {
      page,
      limit,
      total,
      pages: Math.ceil(total / limit),
      employees,
    };

    return NextResponse.json(response, { status: 200 });
  } catch {
    return NextResponse.json({ error: "internal_error" }, { status: 500 });
  }
}
