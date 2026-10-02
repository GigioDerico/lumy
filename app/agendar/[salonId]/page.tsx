import { notFound } from "next/navigation";
import { createServiceRoleClient } from "@/lib/supabase/server";
import type { PublicSalonResponse } from "@/features/booking/types";
import { BookingWizard } from "./booking-wizard";
import { ThemeBoundary } from "@/features/establishment-theme/components/theme-boundary";
import { resolveVisualTheme } from "@/features/establishment-theme/theme";

export default async function Page({ params }: { params: Promise<{ salonId: string }> }) {
  const { salonId } = await params;
  const supabase = createServiceRoleClient(); // server-only; anon não tem EXECUTE nas RPCs
  const { data } = await supabase.rpc("public_get_salon", { p_salon: salonId });
  if (!data) notFound();
  const publicSalon = data as PublicSalonResponse;
  return (
    <ThemeBoundary theme={resolveVisualTheme(publicSalon.salon.visual_theme)}>
      <BookingWizard salonId={salonId} initialData={publicSalon} />
    </ThemeBoundary>
  );
}
