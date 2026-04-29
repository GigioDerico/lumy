import { createServerClient, createServiceRoleClient } from "@/lib/supabase/server";

export type MobileUserRole = "admin" | "professional" | "receptionist";

export type MobileSession = {
  userId: string;
  email: string;
  role: MobileUserRole;
  salonId: string;
  isActive: boolean;
  employee: {
    id: string;
    publicId: number;
    name: string;
    email: string | null;
    phone: string | null;
  } | null;
};

const ALLOWED_ROLES: ReadonlySet<MobileUserRole> = new Set([
  "admin",
  "professional",
  "receptionist",
]);

export async function getMobileSession(): Promise<MobileSession | null> {
  const supabase = await createServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  const admin = createServiceRoleClient();

  const { data: profile } = await admin
    .from("profiles")
    .select("user_id, salon_id, role, is_active")
    .eq("user_id", user.id)
    .maybeSingle();

  if (!profile || !profile.is_active) return null;

  const role = profile.role as MobileUserRole;
  if (!ALLOWED_ROLES.has(role)) return null;

  const { data: employee } = await admin
    .from("employees")
    .select("id, public_id, name, email, phone")
    .eq("user_id", user.id)
    .is("deleted_at", null)
    .maybeSingle();

  return {
    userId: user.id,
    email: user.email ?? "",
    role,
    salonId: profile.salon_id,
    isActive: profile.is_active,
    employee: employee
      ? {
          id: employee.id,
          publicId: Number(employee.public_id),
          name: employee.name,
          email: employee.email,
          phone: employee.phone,
        }
      : null,
  };
}
