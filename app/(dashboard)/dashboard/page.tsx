import {
  MetricsGrid,
  RevenueByMethod,
  AppointmentsSummary,
  BirthdaysCard,
  TopServicesTable,
  GeneratedAt,
} from "@/features/dashboard";
import { getViewerRole } from "@/lib/supabase/get-viewer-role";

export default async function DashboardPage() {
  const role = await getViewerRole();
  const canViewFinancials = role === "admin";

  return (
    <section className="mx-auto flex w-full max-w-6xl flex-col gap-6 md:gap-8">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">Visão geral</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Acompanhe os principais números do salão hoje.
        </p>
      </header>

      <MetricsGrid />

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 md:gap-6">
        {canViewFinancials ? <RevenueByMethod /> : null}
        <AppointmentsSummary />
      </div>

      <BirthdaysCard />

      <TopServicesTable />

      <GeneratedAt />
    </section>
  );
}
