import { notFound } from "next/navigation";
import { BookingWizard } from "./booking-wizard";
import { ThemeBoundary } from "@/features/establishment-theme/components/theme-boundary";
import { resolveVisualTheme } from "@/features/establishment-theme/theme";
import { getPublicSalon } from "@/features/booking/server/get-public-salon";

export default async function Page({ params }: { params: Promise<{ salonId: string }> }) {
  const { salonId } = await params;
  const publicSalon = await getPublicSalon(salonId);
  if (!publicSalon) notFound();
  return (
    <ThemeBoundary theme={resolveVisualTheme(publicSalon.salon.visual_theme)}>
      <BookingWizard salonId={salonId} initialData={publicSalon} />
    </ThemeBoundary>
  );
}
