import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { createServerClient, createServiceRoleClient } from "@/lib/supabase/server";
import { buildPayClosureOptions } from "@/features/employee-payments/lib/payment-options";

const PaySchema = z.object({
  closurePublicId: z.number().int().positive(),
  createExpense: z.boolean().default(true),
  registerCashOutflow: z.boolean().optional(),
  markAsPaid: z.boolean().optional(),
  paymentMethod: z.string().nullable().optional(),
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
    const parsed = PaySchema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ error: "validation_error" }, { status: 400 });

    let options;
    try {
      options = buildPayClosureOptions({
        createExpense: parsed.data.createExpense,
        registerCashOutflow: parsed.data.registerCashOutflow ?? parsed.data.markAsPaid ?? false,
        paymentMethod: parsed.data.paymentMethod,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : "validation_error";
      return NextResponse.json({ error: message }, { status: 400 });
    }

    const { data, error } = await admin.rpc("pay_employee_closure", {
      p_salon_id: profile.salon_id,
      p_closure_public_id: parsed.data.closurePublicId,
      p_created_by: profile.user_id,
      p_create_expense: options.createExpense,
      p_register_cash_outflow: options.registerCashOutflow,
      p_payment_method: options.paymentMethod,
    });

    if (error) {
      console.error("[POST /api/employee-payments/pay] RPC error:", error);
      return NextResponse.json({ error: "internal_error" }, { status: 500 });
    }

    if (data.status === "already_paid") {
      return NextResponse.json({ error: "already_paid" }, { status: 409 });
    }
    if (data.status === "not_found") {
      return NextResponse.json({ error: "not_found" }, { status: 404 });
    }
    if (data.status === "cash_not_open") {
      return NextResponse.json({ error: "cash_not_open" }, { status: 409 });
    }
    if (data.status === "payment_method_required" || data.status === "invalid_payment_method" || data.status === "invalid_amount") {
      return NextResponse.json({ error: data.status }, { status: 422 });
    }

    return NextResponse.json(data);
  } catch (err) {
    console.error("[POST /api/employee-payments/pay] UNCAUGHT:", err);
    return NextResponse.json({ error: "internal_error" }, { status: 500 });
  }
}
