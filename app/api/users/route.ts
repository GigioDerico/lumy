import { NextResponse } from "next/server";

import type { UsersResponse } from "@/features/users/types";
import { createServerClient, createServiceRoleClient } from "@/lib/supabase/server";

type ProfileRow = {
  public_id: number;
  name: string;
  phone: string | null;
  role: "admin" | "professional" | "receptionist";
  is_active: boolean;
  user_id: string;
  created_at: string;
};

type EmployeeRow = {
  public_id: number;
  user_id: string;
  name: string;
  email: string | null;
  phone: string | null;
  commission_rate: number;
};

export async function GET() {
  const supabase = await createServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }

  const { data: viewerProfile } = await supabase
    .from("profiles")
    .select("role, salon_id, is_active")
    .eq("user_id", user.id)
    .maybeSingle<{ role: string; salon_id: string; is_active: boolean }>();

  if (!viewerProfile?.is_active || viewerProfile.role !== "admin") {
    return NextResponse.json({ error: "Acesso negado." }, { status: 403 });
  }

  const serviceRole = createServiceRoleClient();

  const { data: profiles, error: profilesError } = await serviceRole
    .from("profiles")
    .select("public_id, name, phone, role, is_active, user_id, created_at")
    .eq("salon_id", viewerProfile.salon_id)
    .is("deleted_at", null)
    .order("created_at", { ascending: true })
    .returns<ProfileRow[]>();

  if (profilesError) {
    console.error("Failed to fetch users", profilesError);
    return NextResponse.json({ error: "Erro interno." }, { status: 500 });
  }

  const { data: authUsers } = await serviceRole.auth.admin.listUsers({
    perPage: 1000,
  });

  const userIds = (profiles ?? []).map((profile) => profile.user_id);
  const { data: employees, error: employeesError } = userIds.length
    ? await serviceRole
        .from("employees")
        .select("public_id, user_id, name, email, phone, commission_rate")
        .eq("salon_id", viewerProfile.salon_id)
        .in("user_id", userIds)
        .is("deleted_at", null)
        .returns<EmployeeRow[]>()
    : { data: [], error: null };

  if (employeesError) {
    console.error("Failed to fetch user employees", employeesError);
    return NextResponse.json({ error: "Erro interno." }, { status: 500 });
  }

  const authUserMap = new Map(
    (authUsers?.users ?? []).map((u) => [u.id, u])
  );
  const employeeMap = new Map((employees ?? []).map((employee) => [employee.user_id, employee]));
  const profileByUserId = new Map((profiles ?? []).map((p) => [p.user_id, p]));

  const users: UsersResponse["users"] = (profiles ?? []).map((profile) => {
    const authUser = authUserMap.get(profile.user_id);
    const employee = employeeMap.get(profile.user_id);
    const linkedProfile = employee ? profileByUserId.get(employee.user_id) : null;

    return {
      id: profile.public_id,
      name: profile.name,
      email: authUser?.email ?? "",
      phone: employee?.phone ?? profile.phone ?? null,
      role: profile.role,
      is_active: profile.is_active,
      invite_pending: authUser?.last_sign_in_at == null,
      created_at: profile.created_at,
      employee: employee
        ? {
            id: employee.public_id,
            name: employee.name,
            email: employee.email,
            phone: employee.phone,
            commission_rate: employee.commission_rate,
            user_id: linkedProfile?.public_id ?? null,
          }
        : null,
    };
  });

  return NextResponse.json({ users } satisfies UsersResponse);
}
