import { redirect } from "next/navigation";

import { getViewerContext } from "@/lib/supabase/get-viewer-context";
import { getBookingConfig, BookingSettingsForm } from "@/features/booking-settings";

export default async function AgendamentoConfigRoute() {
  const viewer = await getViewerContext();
  if (!viewer) redirect("/login");
  if (viewer.role !== "admin") redirect("/dashboard");

  const config = await getBookingConfig();
  if (!viewer.salonId) redirect("/dashboard");

  return (
    <section className="mx-auto w-full max-w-3xl space-y-4 md:space-y-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">Parâmetros de agendamento</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Defina os dias e horários disponíveis para os clientes agendarem online.
        </p>
      </header>

      <BookingSettingsForm initial={config} salonId={viewer.salonId} />
    </section>
  );
}
