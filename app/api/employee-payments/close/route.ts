import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import React from "react";
import { renderToBuffer } from "@react-pdf/renderer";

import { createServerClient, createServiceRoleClient } from "@/lib/supabase/server";
import { ReceiptDocument } from "@/features/employee-payments/components/receipt-document";
import { resolveVisualTheme } from "@/features/establishment-theme/theme";
import { buildPayClosureOptions } from "@/features/employee-payments/lib/payment-options";

const CloseSchema = z.object({
  employeePublicId: z.number().int().positive(),
  from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  commissionIds: z.array(z.string().uuid()).min(1),
  valeIds: z.array(z.string().uuid()).default([]),
  createExpense: z.boolean().optional(),
  registerCashOutflow: z.boolean().optional(),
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
    const parsed = CloseSchema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ error: "validation_error" }, { status: 400 });

    let paymentOptions;
    try {
      paymentOptions = buildPayClosureOptions({
        createExpense: parsed.data.createExpense,
        registerCashOutflow: parsed.data.registerCashOutflow ?? false,
        paymentMethod: parsed.data.paymentMethod,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : "validation_error";
      return NextResponse.json({ error: message }, { status: 400 });
    }

    if (paymentOptions.registerCashOutflow) {
      const today = new Date().toISOString().split("T")[0];
      const { data: openCash } = await admin
        .from("cashier_day_sessions")
        .select("id")
        .eq("salon_id", profile.salon_id)
        .eq("business_date", today)
        .is("closed_at", null)
        .maybeSingle<{ id: string }>();

      if (!openCash) {
        return NextResponse.json({ error: "cash_not_open" }, { status: 409 });
      }
    }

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

    const closurePublicId = data.closure_public_id;

    try {
      const { data: salonIdentity, error: themeError } = await admin
        .from("salons")
        .select("visual_theme")
        .eq("id", profile.salon_id)
        .maybeSingle<{ visual_theme: string | null }>();
      if (themeError) {
        console.error("[POST /api/employee-payments/close] Theme lookup error:", themeError.code);
        throw themeError;
      }
      if (!salonIdentity) {
        console.error("[POST /api/employee-payments/close] Theme lookup error: salon_not_found");
        throw new Error("salon_identity_not_found");
      }
      const visualTheme = resolveVisualTheme(salonIdentity.visual_theme);

      const { data: detail } = await admin.rpc("get_closure_detail", {
        p_salon_id: profile.salon_id,
        p_closure_public_id: closurePublicId,
      });

      if (detail?.status === "ok") {
        // @ts-expect-error @react-pdf/renderer types expect DocumentProps
        const buffer = await renderToBuffer(React.createElement(ReceiptDocument, { data: detail, visualTheme }));

        const path = `clo_${closurePublicId}/comprovante.pdf`;
        const { error: uploadError } = await admin.storage
          .from("receipts")
          .upload(path, buffer, {
            contentType: "application/pdf",
            upsert: true,
          });

        if (uploadError) {
          console.error("[POST /api/employee-payments/close] upload error:", uploadError);
        } else {
          await admin
            .from("employee_payment_closures")
            .update({ receipt_path: path })
            .eq("salon_id", profile.salon_id)
            .eq("public_id", closurePublicId);
        }
      }
    } catch (pdfErr) {
      console.error("[POST /api/employee-payments/close] PDF generation error:", pdfErr);
    }

    return NextResponse.json(data);
  } catch (err) {
    console.error("[POST /api/employee-payments/close] UNCAUGHT:", err);
    return NextResponse.json({ error: "internal_error" }, { status: 500 });
  }
}
