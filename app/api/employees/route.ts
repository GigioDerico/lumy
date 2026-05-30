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
  commission_rate: z.number().min(0).max(100).default(0),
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
  commission_rate: number;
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
  commission_rate: number;
  created_at: string;
};

type UserProfileRow = {
  public_id: number;
  name: string;
  phone: string | null;
  role: "admin" | "professional" | "receptionist";
  is_active: boolean;
  user_id: string;
  created_at: string;
};

type LinkedEmployeeRow = {
  public_id: number;
  user_id: string;
  email: string | null;
  phone: string | null;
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
        commission_rate: payload.commission_rate,
      })
      .select("public_id, name, email, phone, commission_rate, created_at")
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
      commission_rate: createdEmployee.commission_rate,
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
    const { data: users, error: usersError } = await adminClient
      .from("profiles")
      .select("public_id, name, phone, role, is_active, user_id, created_at")
      .eq("salon_id", profile.salon_id)
      .order("created_at", { ascending: false })
      .returns<UserProfileRow[]>();

    if (usersError) throw usersError;

    const userIds = (users ?? []).map((row) => row.user_id);
    const { data: linkedEmployees, error: linkedEmployeesError } = userIds.length
      ? await adminClient
          .from("employees")
          .select("public_id, user_id, email, phone")
          .eq("salon_id", profile.salon_id)
          .in("user_id", userIds)
          .is("deleted_at", null)
          .returns<LinkedEmployeeRow[]>()
      : { data: [], error: null };

    if (linkedEmployeesError) throw linkedEmployeesError;

    const { data: rawEmployeeStats, error: rpcError } = await adminClient.rpc("get_employees_list", {
      p_salon_id: profile.salon_id,
      p_search: "",
      p_limit: 1000,
      p_offset: 0,
    });

    if (rpcError) throw rpcError;

    const employeeByUserId = new Map(
      (linkedEmployees ?? []).map((employee) => [employee.user_id, employee])
    );
    const statsResult = rawEmployeeStats as unknown as RpcResult;
    const statsByEmployeePublicId = new Map(
      (statsResult.employees ?? []).map((row) => [Number(row.id), row])
    );

    const authUsers = await adminClient.auth.admin.listUsers({ perPage: 1000 });
    const authUserById = new Map((authUsers.data?.users ?? []).map((authUser) => [authUser.id, authUser]));

    const normalizedSearch = search.trim().toLowerCase();
    const allEmployees: Employee[] = (users ?? [])
      .map((row) => {
        const linkedEmployee = employeeByUserId.get(row.user_id);
        const stats = linkedEmployee
          ? statsByEmployeePublicId.get(Number(linkedEmployee.public_id))
          : undefined;
        const authUser = authUserById.get(row.user_id);
        const email = linkedEmployee?.email ?? authUser?.email ?? null;
        const phone = linkedEmployee?.phone ?? row.phone ?? null;

        return {
          id: Number(linkedEmployee?.public_id ?? row.public_id),
          uuid: row.user_id,
          name: row.name,
          email,
          phone,
          role: row.role,
          is_active: row.is_active,
          invite_pending: authUser?.last_sign_in_at == null,
          total_services: Number(stats?.total_services ?? 0),
          total_commissions: Number(stats?.total_commissions ?? 0) / 100,
          commission_rate: Number(stats?.commission_rate ?? 0),
          created_at: row.created_at,
        };
      })
      .filter((row) => {
        if (!normalizedSearch) return true;
        return [row.name, row.email, row.phone]
          .filter(Boolean)
          .some((value) => value?.toLowerCase().includes(normalizedSearch));
      });

    const total = allEmployees.length;
    const employees = allEmployees.slice((page - 1) * limit, page * limit);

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
