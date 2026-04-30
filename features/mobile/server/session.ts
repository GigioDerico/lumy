import { createServerClient, createServiceRoleClient } from "@/lib/supabase/server";

export type MobileEmployeeSession = {
  userId: string;
  email: string;
  role: string;
  salonId: string;
  employeeId: string;
  employeePublicId: number;
  employeeName: string;
};

export async function getRequiredMobileEmployeeSession(): Promise<
  | { ok: true; session: MobileEmployeeSession }
  | { ok: false; status: 401 | 403; error: "unauthorized" | "employee_not_linked" }
> {
  const supabase = await createServerClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();
  if (error || !user) return { ok: false, status: 401, error: "unauthorized" };

  const admin = createServiceRoleClient();
  const { data: profile } = await admin
    .from("profiles")
    .select("role, salon_id, is_active")
    .eq("user_id", user.id)
    .maybeSingle<{ role: string; salon_id: string; is_active: boolean }>();

  if (!profile || !profile.is_active) return { ok: false, status: 401, error: "unauthorized" };

  const { data: employee } = await admin
    .from("employees")
    .select("id, public_id, name")
    .eq("user_id", user.id)
    .eq("salon_id", profile.salon_id)
    .is("deleted_at", null)
    .maybeSingle<{ id: string; public_id: number; name: string }>();

  if (!employee) return { ok: false, status: 403, error: "employee_not_linked" };

  return {
    ok: true,
    session: {
      userId: user.id,
      email: user.email ?? "",
      role: profile.role,
      salonId: profile.salon_id,
      employeeId: employee.id,
      employeePublicId: Number(employee.public_id),
      employeeName: employee.name,
    },
  };
}
