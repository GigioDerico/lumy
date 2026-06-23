import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createServiceRoleClient } from "@/lib/supabase/server";
import { createRateLimiter } from "@/lib/security/rate-limit";

const QuerySchema = z.object({
  salonId: z.string().uuid(),
  service_id: z.coerce.number().int().min(1),
  employee_id: z.coerce.number().int(), // -1 => sem preferência
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

// Rate-limit por IP: a RPC roda um loop O(profissionais × slots); evita DoS público.
const limiter = createRateLimiter({ limit: 60, windowMs: 60_000 });

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const parsed = QuerySchema.safeParse({
    salonId: sp.get("salonId") ?? undefined,
    service_id: sp.get("service_id") ?? undefined,
    employee_id: sp.get("employee_id") ?? undefined,
    date: sp.get("date") ?? undefined,
  });
  if (!parsed.success) {
    return NextResponse.json({ error: "validation_error" }, { status: 400 });
  }
  const ip = req.headers.get("x-forwarded-for") ?? "unknown";
  if (!limiter.check(ip)) {
    return NextResponse.json({ error: "rate_limited" }, { status: 429 });
  }
  const supabase = createServiceRoleClient();
  const { data, error } = await supabase.rpc("public_get_day_schedule", {
    p_salon: parsed.data.salonId,
    p_service: parsed.data.service_id,
    p_employee: parsed.data.employee_id,
    p_date: parsed.data.date,
  });
  if (error) return NextResponse.json({ error: "internal_error" }, { status: 500 });
  return NextResponse.json({ date: parsed.data.date, ...(data ?? { service_minutes: 0, step_minutes: 30, rows: [] }) });
}
