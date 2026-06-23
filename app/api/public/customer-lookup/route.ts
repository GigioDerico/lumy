import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createServiceRoleClient } from "@/lib/supabase/server";
import { createRateLimiter } from "@/lib/security/rate-limit";

const QuerySchema = z.object({
  salonId: z.string().uuid(),
  phone: z.string().min(8),
});

// Rate-limit por IP (não por telefone): impede enumeração de números/nomes a partir
// de um mesmo IP variando o telefone.
const limiter = createRateLimiter({ limit: 30, windowMs: 60_000 });

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const parsed = QuerySchema.safeParse({
    salonId: sp.get("salonId") ?? undefined,
    phone: sp.get("phone") ?? undefined,
  });
  if (!parsed.success) {
    return NextResponse.json({ error: "validation_error" }, { status: 400 });
  }
  const ip = req.headers.get("x-forwarded-for") ?? "unknown";
  if (!limiter.check(ip)) {
    return NextResponse.json({ error: "rate_limited" }, { status: 429 });
  }
  const supabase = createServiceRoleClient();
  const { data, error } = await supabase.rpc("public_lookup_customer", {
    p_salon: parsed.data.salonId,
    p_phone: parsed.data.phone,
  });
  if (error) return NextResponse.json({ error: "internal_error" }, { status: 500 });
  return NextResponse.json(data);
}
