import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createServiceRoleClient } from "@/lib/supabase/server";
import { verifyTurnstile } from "@/lib/security/turnstile";
import { createRateLimiter } from "@/lib/security/rate-limit";
import { normalizePhone, isValidMobile } from "@/features/booking/lib/phone";

const BodySchema = z.object({
  salonId: z.string().uuid(),
  customer: z.object({ name: z.string().trim().min(1).max(120), phone: z.string() }),
  service_id: z.number().int().min(1),
  employee_id: z.number().int().nullable(),
  start_time: z.string().datetime({ offset: true }),
  turnstileToken: z.string().min(1),
});

const limiter = createRateLimiter({ limit: 5, windowMs: 60 * 60_000 });

export async function POST(req: NextRequest) {
  const json = await req.json().catch(() => null);
  const parsed = BodySchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: "validation_error" }, { status: 400 });
  }
  const body = parsed.data;
  if (!isValidMobile(body.customer.phone)) {
    return NextResponse.json({ error: "invalid_phone" }, { status: 400 });
  }

  const ip = req.headers.get("x-forwarded-for") ?? "unknown";
  if (!(await verifyTurnstile(body.turnstileToken, ip))) {
    return NextResponse.json({ error: "bot_check_failed" }, { status: 403 });
  }
  if (!limiter.check(`${ip}:${normalizePhone(body.customer.phone)}`)) {
    return NextResponse.json({ error: "rate_limited" }, { status: 429 });
  }

  const supabase = createServiceRoleClient();
  const { data, error } = await supabase.rpc("public_create_booking", {
    p_salon: body.salonId,
    p_name: body.customer.name,
    p_phone: body.customer.phone,
    p_service: body.service_id,
    p_employee: body.employee_id ?? -1,
    p_start: body.start_time,
  });

  if (error) {
    if (error.code === "23P01") {
      return NextResponse.json({ error: "slot_taken" }, { status: 409 });
    }
    if (error.code === "P0002") {
      return NextResponse.json({ error: "not_found" }, { status: 404 });
    }
    return NextResponse.json({ error: "internal_error" }, { status: 500 });
  }
  return NextResponse.json(data);
}
