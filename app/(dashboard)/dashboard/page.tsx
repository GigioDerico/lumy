import {
  MetricsGrid,
  RevenueByMethod,
  AppointmentsSummary,
  TopServicesTable,
  GeneratedAt,
} from "@/features/dashboard";

export default function DashboardPage() {
  return (
    <section className="mx-auto flex w-full max-w-6xl flex-col gap-8">
      <header>
        <h1 className="text-3xl font-semibold tracking-tight">Visão geral</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Acompanhe os principais números do salão hoje.
        </p>
      </header>

      <MetricsGrid />

      <div className="grid gap-6 md:grid-cols-2">
        <RevenueByMethod />
        <AppointmentsSummary />
      </div>

      <TopServicesTable />

      <GeneratedAt />
    </section>
  );
}
