import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { createServerClient, createServiceRoleClient } from "@/lib/supabase/server";

type ProfileRow = {
  role: string;
  salon_id: string;
  user_id: string;
};

async function canViewClosure(
  admin: ReturnType<typeof createServiceRoleClient>,
  profile: ProfileRow,
  closurePublicId: number
) {
  if (profile.role === "admin") return true;

  const { data: closure } = await admin
    .from("employee_payment_closures")
    .select("employee_id")
    .eq("salon_id", profile.salon_id)
    .eq("public_id", closurePublicId)
    .maybeSingle<{ employee_id: string }>();

  if (!closure) return false;
  if (profile.role !== "professional") return false;

  const { data: employee } = await admin
    .from("employees")
    .select("id")
    .eq("salon_id", profile.salon_id)
    .eq("user_id", profile.user_id)
    .eq("id", closure.employee_id)
    .is("deleted_at", null)
    .maybeSingle<{ id: string }>();

  return Boolean(employee);
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ publicId: string }> }
) {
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

    const { publicId } = await params;
    const parsed = z.coerce.number().int().positive().safeParse(publicId);
    if (!parsed.success) return NextResponse.json({ error: "validation_error" }, { status: 400 });

    if (!profile || !(await canViewClosure(admin, profile, parsed.data))) {
      return NextResponse.json({ error: "forbidden" }, { status: 403 });
    }

    const { data, error } = await admin.rpc("get_closure_detail", {
      p_salon_id: profile.salon_id,
      p_closure_public_id: parsed.data,
    });

    if (error) {
      console.error("[GET /api/employee-payments/closures/:id] RPC error:", error);
      return NextResponse.json({ error: "internal_error" }, { status: 500 });
    }

    if (data?.status === "not_found") {
      return NextResponse.json({ error: "not_found" }, { status: 404 });
    }

    return NextResponse.json(data);
  } catch (err) {
    console.error("[GET /api/employee-payments/closures/:id] UNCAUGHT:", err);
    return NextResponse.json({ error: "internal_error" }, { status: 500 });
  }
}
