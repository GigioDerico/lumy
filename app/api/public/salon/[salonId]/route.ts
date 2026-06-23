import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createServiceRoleClient } from "@/lib/supabase/server";
import type { PublicSalonResponse } from "@/features/booking/types";

const ParamsSchema = z.object({ salonId: z.string().uuid() });

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ salonId: string }> }
) {
  const parsed = ParamsSchema.safeParse(await params);
  if (!parsed.success) {
    return NextResponse.json({ error: "validation_error" }, { status: 400 });
  }
  const supabase = createServiceRoleClient();
  const { data, error } = await supabase.rpc("public_get_salon", {
    p_salon: parsed.data.salonId,
  });
  if (error) return NextResponse.json({ error: "internal_error" }, { status: 500 });
  if (!data) return NextResponse.json({ error: "not_found" }, { status: 404 });
  return NextResponse.json(data as PublicSalonResponse);
}
