import { NextResponse } from "next/server";

import { getRequiredMobileEmployeeSession } from "@/features/mobile/server/session";
import { createServiceRoleClient } from "@/lib/supabase/server";

type ServiceRow = {
  public_id: number;
  name: string;
  price: number;
};

export async function GET() {
  const auth = await getRequiredMobileEmployeeSession();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const admin = createServiceRoleClient();
  const { data, error } = await admin
    .from("services")
    .select("public_id, name, price")
    .eq("salon_id", auth.session.salonId)
    .eq("active", true)
    .is("deleted_at", null)
    .order("name", { ascending: true })
    .returns<ServiceRow[]>();

  if (error) {
    console.error("[api/mobile/services]", error);
    return NextResponse.json({ error: "internal_error" }, { status: 500 });
  }

  return NextResponse.json({
    services: (data ?? []).map((service) => ({
      publicId: Number(service.public_id),
      name: service.name,
      price: Number(service.price),
    })),
  });
}
