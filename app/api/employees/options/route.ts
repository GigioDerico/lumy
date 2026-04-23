import { NextResponse } from "next/server";

import { createServerClient, createServiceRoleClient } from "@/lib/supabase/server";

const ALLOWED_ROLES = ["admin", "receptionist", "professional"] as const;

type ProfileRow = {
  role: string;
  salon_id: string;
  is_active: boolean;
};

type EmployeeRow = {
  public_id: number;
  name: string;
};

export async function GET() {
  const supabase = await createServerClient();
  const {
    data: { user },
    error: sessionError,
  } = await supabase.auth.getUser();

  if (sessionError || !user) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const adminClient = createServiceRoleClient();
  const { data: profile, error: profileError } = await adminClient
    .from("profiles")
    .select("role, salon_id, is_active")
    .eq("user_id", user.id)
    .maybeSingle<ProfileRow>();

  if (profileError || !profile || !profile.is_active) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  if (!(ALLOWED_ROLES as readonly string[]).includes(profile.role)) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  try {
    if (profile.role === "professional") {
      const { data: ownEmployee, error: ownEmployeeError } = await adminClient
        .from("employees")
        .select("public_id, name")
        .eq("user_id", user.id)
        .eq("salon_id", profile.salon_id)
        .is("deleted_at", null)
        .maybeSingle<EmployeeRow>();

      if (ownEmployeeError) {
        throw ownEmployeeError;
      }

      return NextResponse.json({
        employees: ownEmployee
          ? [{ id: Number(ownEmployee.public_id), name: ownEmployee.name }]
          : [],
      });
    }

    const { data: employees, error: employeesError } = await adminClient
      .from("employees")
      .select("public_id, name")
      .eq("salon_id", profile.salon_id)
      .is("deleted_at", null)
      .order("name", { ascending: true })
      .returns<EmployeeRow[]>();

    if (employeesError) {
      throw employeesError;
    }

    return NextResponse.json({
      employees: (employees ?? []).map((employee) => ({
        id: Number(employee.public_id),
        name: employee.name,
      })),
    });
  } catch {
    return NextResponse.json({ error: "internal_error" }, { status: 500 });
  }
}
