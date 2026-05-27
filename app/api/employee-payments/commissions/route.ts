import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { createServerClient, createServiceRoleClient } from "@/lib/supabase/server";

const QuerySchema = z.object({
  employeePublicId: z.coerce.number().int().positive(),
  from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

type ProfileRow = {
  role: string;
  salon_id: string;
  user_id: string;
};

async function canReadEmployeePayments(
  admin: ReturnType<typeof createServiceRoleClient>,
  profile: ProfileRow,
  employeePublicId: number
) {
  if (profile.role === "admin") return true;
  if (profile.role !== "professional") return false;

  const { data: employee } = await admin
    .from("employees")
    .select("public_id")
    .eq("salon_id", profile.salon_id)
    .eq("user_id", profile.user_id)
    .eq("public_id", employeePublicId)
    .is("deleted_at", null)
    .maybeSingle<{ public_id: number }>();

  return Boolean(employee);
}

export async function GET(request: NextRequest) {
  try {
    const supabase = await createServerClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

    const admin = createServiceRoleClient();
    const { data: profile } = await admin
      .from("profiles")
      .select("role, salon_id, user_id")
      .eq("user_id", user.id)
      .maybeSingle<ProfileRow>();

    const searchParams = request.nextUrl.searchParams;
    const parsed = QuerySchema.safeParse({
      employeePublicId: searchParams.get("employeePublicId"),
      from: searchParams.get("from"),
      to: searchParams.get("to"),
    });

    if (!parsed.success) return NextResponse.json({ error: "validation_error" }, { status: 400 });

    if (!profile || !(await canReadEmployeePayments(admin, profile, parsed.data.employeePublicId))) {
      return NextResponse.json({ error: "forbidden" }, { status: 403 });
    }

    const { data, error } = await admin.rpc("get_unpaid_commissions", {
      p_salon_id: profile.salon_id,
      p_employee_public_id: parsed.data.employeePublicId,
      p_from: parsed.data.from,
      p_to: parsed.data.to,
    });

    if (error) {
      console.error("[GET /api/employee-payments/commissions] RPC error:", error);
      return NextResponse.json({ error: "internal_error" }, { status: 500 });
    }

    if (data.status === "not_found") {
      return NextResponse.json({ error: "not_found" }, { status: 404 });
    }

    return NextResponse.json(data);
  } catch (err) {
    console.error("[GET /api/employee-payments/commissions] UNCAUGHT:", err);
    return NextResponse.json({ error: "internal_error" }, { status: 500 });
  }
}
