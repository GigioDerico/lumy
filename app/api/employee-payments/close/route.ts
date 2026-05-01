import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { createServerClient, createServiceRoleClient } from "@/lib/supabase/server";

const CloseSchema = z.object({
  employeePublicId: z.number().int().positive(),
  from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  commissionIds: z.array(z.string().uuid()).min(1),
  valeIds: z.array(z.string().uuid()).default([]),
});

export async function POST(request: NextRequest) {
  try {
    const supabase = await createServerClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

    const admin = createServiceRoleClient();
    const { data: profile } = await admin
      .from("profiles")
      .select("role, salon_id, user_id")
      .eq("user_id", user.id)
      .maybeSingle<{ role: string; salon_id: string; user_id: string }>();

    if (!profile || profile.role !== "admin") return NextResponse.json({ error: "forbidden" }, { status: 403 });

    const body = await request.json().catch(() => null);
    const parsed = CloseSchema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ error: "validation_error" }, { status: 400 });

    const { data, error } = await admin.rpc("close_employee_payment", {
      p_salon_id: profile.salon_id,
      p_employee_public_id: parsed.data.employeePublicId,
      p_from: parsed.data.from,
      p_to: parsed.data.to,
      p_commission_ids: parsed.data.commissionIds,
      p_vale_ids: parsed.data.valeIds,
      p_created_by: profile.user_id,
    });

    if (error) {
      console.error("[POST /api/employee-payments/close] RPC error:", error);
      return NextResponse.json({ error: "internal_error" }, { status: 500 });
    }

    if (data.status === "vales_exceed_commission") {
      return NextResponse.json({ error: "vales_exceed_commission" }, { status: 422 });
    }
    if (data.status === "invalid_commissions") {
      return NextResponse.json({ error: "invalid_commissions" }, { status: 422 });
    }
    if (data.status === "not_found") {
      return NextResponse.json({ error: "not_found" }, { status: 404 });
    }
    if (data.status === "invalid_vales") {
      return NextResponse.json({ error: "invalid_vales" }, { status: 422 });
    }

    return NextResponse.json(data);
  } catch (err) {
    console.error("[POST /api/employee-payments/close] UNCAUGHT:", err);
    return NextResponse.json({ error: "internal_error" }, { status: 500 });
  }
}
