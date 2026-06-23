import { redirect } from "next/navigation";

import { DashboardShell } from "@/components/lumy/dashboard-shell";
import { RealtimeSubscriber } from "@/components/shared/realtime-subscriber";
import { SalonProvider } from "@/components/shared/salon-context";
import { EnabledModulesProvider } from "@/features/modules/context/enabled-modules-context";
import { getEnabledModules } from "@/lib/admin/enabled-modules";
import { getViewerContext } from "@/lib/supabase/get-viewer-context";
import { createServerClient } from "@/lib/supabase/server";

export default async function DashboardLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  // Shared, request-cached: layout + page + helpers reuse this single
  // getUser() + profiles query instead of each issuing their own.
  const viewer = await getViewerContext();

  if (!viewer) {
    redirect("/login");
  }

  // Gate: perfil ausente => salão pendente de aprovação
  if (!viewer.role && !viewer.salonId) {
    redirect("/aguardando-aprovacao");
  }

  const displayName = viewer.name ?? "Usuário";
  const roleLabel =
    viewer.role === "admin"
      ? "Administração"
      : viewer.role === "professional"
        ? "Profissional"
        : viewer.role === "receptionist"
          ? "Recepção"
          : "Equipe";

  let salonName: string | null = null;
  if (viewer.salonId) {
    const supabase = await createServerClient();
    const { data: salon } = await supabase
      .from("salons")
      .select("status, name")
      .eq("id", viewer.salonId)
      .maybeSingle<{ status: string; name: string }>();

    if (salon?.status === "pending") {
      redirect("/aguardando-aprovacao");
    }
    salonName = salon?.name ?? null;
  }

  const enabledModules = viewer.salonId
    ? Array.from(await getEnabledModules(viewer.salonId))
    : [];

  return (
    <EnabledModulesProvider value={enabledModules}>
      <SalonProvider value={{ salonId: viewer.salonId, salonName }}>
        {viewer.salonId ? <RealtimeSubscriber salonId={viewer.salonId} /> : null}
        <DashboardShell userName={displayName} userRole={roleLabel} viewerRole={viewer.role} salonId={viewer.salonId}>
          {children}
        </DashboardShell>
      </SalonProvider>
    </EnabledModulesProvider>
  );
}
