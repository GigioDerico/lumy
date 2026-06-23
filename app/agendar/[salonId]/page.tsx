import { notFound } from "next/navigation";
import { createServiceRoleClient } from "@/lib/supabase/server";
import type { PublicSalonResponse } from "@/features/booking/types";
import { BookingWizard } from "./booking-wizard";

export default async function Page({ params }: { params: Promise<{ salonId: string }> }) {
  const { salonId } = await params;
  const supabase = createServiceRoleClient(); // server-only; anon não tem EXECUTE nas RPCs
  const { data } = await supabase.rpc("public_get_salon", { p_salon: salonId });
  if (!data) notFound();
  return <BookingWizard salonId={salonId} initialData={data as PublicSalonResponse} />;
}
