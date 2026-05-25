import {
  MetricsGrid,
  RevenueByMethod,
  AppointmentsSummary,
  BirthdaysCard,
  TopServicesTable,
  GeneratedAt,
} from "@/features/dashboard";

export default function DashboardPage() {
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
        <RevenueByMethod />
        <AppointmentsSummary />
      </div>

      <BirthdaysCard />

      <TopServicesTable />

      <GeneratedAt />
    </section>
  );
}
