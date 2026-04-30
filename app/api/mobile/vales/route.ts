import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { getRequiredMobileEmployeeSession } from "@/features/mobile/server/session";
import { createServiceRoleClient } from "@/lib/supabase/server";

const CreateMobileValeSchema = z.object({
  amount: z.coerce.number().int().positive(),
  notes: z.string().trim().max(500).optional(),
});

export async function POST(request: NextRequest) {
  const auth = await getRequiredMobileEmployeeSession();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const body = (await request.json().catch(() => null)) as unknown;
  const parsed = CreateMobileValeSchema.safeParse(body ?? {});
  if (!parsed.success) {
    return NextResponse.json({ error: "validation_error" }, { status: 400 });
  }

  const now = new Date().toISOString();
  const admin = createServiceRoleClient();
  const { data, error } = await admin
    .from("employee_advances")
    .insert({
      salon_id: auth.session.salonId,
      employee_id: auth.session.employeeId,
      requested_by_employee_id: auth.session.employeeId,
      amount: parsed.data.amount,
      status: "pending",
      reason: "Solicitação pelo app mobile",
      description: parsed.data.notes || null,
      requested_by: auth.session.userId,
      requested_at: now,
    })
    .select("id, public_id")
    .single<{ id: string; public_id: number }>();

  if (error || !data) {
    console.error("[api/mobile/vales]", error);
    return NextResponse.json({ error: "internal_error" }, { status: 500 });
  }

  return NextResponse.json(
    {
      id: data.id,
      publicId: Number(data.public_id),
    },
    { status: 201 }
  );
}
