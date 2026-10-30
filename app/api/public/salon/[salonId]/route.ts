import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import type { PublicSalonResponse } from "@/features/booking/types";
import { getPublicSalon } from "@/features/booking/server/get-public-salon";

const ParamsSchema = z.object({ salonId: z.string().uuid() });

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ salonId: string }> }
) {
  const parsed = ParamsSchema.safeParse(await params);
  if (!parsed.success) {
    return NextResponse.json({ error: "validation_error" }, { status: 400 });
  }
  const publicSalon = await getPublicSalon(parsed.data.salonId);
  if (!publicSalon) return NextResponse.json({ error: "not_found" }, { status: 404 });
  return NextResponse.json(publicSalon satisfies PublicSalonResponse);
}
