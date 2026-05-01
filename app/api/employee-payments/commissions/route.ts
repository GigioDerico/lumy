import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { createServerClient, createServiceRoleClient } from "@/lib/supabase/server";

const QuerySchema = z.object({
  employeePublicId: z.coerce.number().int().positive(),
  from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

export async function GET(request: NextRequest) {
  try {
    const supabase = await createServerClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

    const admin = createServiceRoleClient();
    const { data: profile } = await admin
      .from("profiles")
      .select("role, salon_id")
      .eq("user_id", user.id)
      .maybeSingle<{ role: string; salon_id: string }>();

    if (!profile || profile.role !== "admin") return NextResponse.json({ error: "forbidden" }, { status: 403 });

    const searchParams = request.nextUrl.searchParams;
    const parsed = QuerySchema.safeParse({
      employeePublicId: searchParams.get("employeePublicId"),
      from: searchParams.get("from"),
      to: searchParams.get("to"),
    });

    if (!parsed.success) return NextResponse.json({ error: "validation_error" }, { status: 400 });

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
