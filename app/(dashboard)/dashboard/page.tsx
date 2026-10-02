import {
  MetricsGrid,
  RevenueByMethod,
  ComandasToday,
  BirthdaysCard,
  TopServicesTable,
  GeneratedAt,
} from "@/features/dashboard";
import { getViewerRole } from "@/lib/supabase/get-viewer-role";
import { isPlatformAdmin } from "@/lib/admin/is-platform-admin";

export default async function DashboardPage() {
  const role = await getViewerRole();
  const platformAdmin = await isPlatformAdmin();
  const canViewFinancials = platformAdmin || role === "admin";

  return (
    <section className="mx-auto flex w-full max-w-6xl flex-col gap-6 md:gap-8">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">Visão geral</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {platformAdmin
            ? "Acompanhe os principais números de todos os estabelecimentos."
            : "Acompanhe os principais números do estabelecimento hoje."}
        </p>
      </header>

      <MetricsGrid />

      {canViewFinancials ? <RevenueByMethod /> : null}

      <ComandasToday showFinancial={canViewFinancials} />

      <BirthdaysCard />

      <TopServicesTable />

      <GeneratedAt />
    </section>
  );
}
