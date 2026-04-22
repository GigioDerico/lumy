import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import type { Employee, EmployeesResponse } from "@/features/employees/types";
import { createServerClient, createServiceRoleClient } from "@/lib/supabase/server";

const QuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().default(""),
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
