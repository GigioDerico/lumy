import { redirect } from "next/navigation";

import { DashboardShell } from "@/components/lumy/dashboard-shell";
import { RealtimeSubscriber } from "@/components/shared/realtime-subscriber";
import { EnabledModulesProvider } from "@/features/modules/context/enabled-modules-context";
import { getEnabledModules } from "@/lib/admin/enabled-modules";
import { createServerClient } from "@/lib/supabase/server";

export default async function DashboardLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const supabase = await createServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const fallbackName =
    (user.user_metadata?.name as string | undefined) ??
    user.email?.split("@")[0] ??
    "Usuário";

  let displayName = fallbackName;
  let roleLabel = "Equipe";

  const { data: profile } = await supabase
    .from("profiles")
    .select("name, role, salon_id")
    .eq("user_id", user.id)
    .maybeSingle<{ name: string; role: "admin" | "professional" | "receptionist"; salon_id: string }>();

  if (profile?.name) {
    displayName = profile.name;
  }

  if (profile?.role) {
    roleLabel =
      profile.role === "admin"
        ? "Administração"
        : profile.role === "professional"
          ? "Profissional"
          : "Recepção";
  }

  // Gate: salão pendente de aprovação
  if (!profile) {
    redirect("/aguardando-aprovacao");
  }

  if (profile.salon_id) {
    const { data: salon } = await supabase
      .from("salons")
      .select("status")
      .eq("id", profile.salon_id)
      .maybeSingle<{ status: string }>();

    if (salon?.status === "pending") {
      redirect("/aguardando-aprovacao");
    }
  }

  const enabledModules = profile?.salon_id
    ? Array.from(await getEnabledModules(profile.salon_id))
    : [];

  return (
    <EnabledModulesProvider value={enabledModules}>
      <>
        {profile?.salon_id ? <RealtimeSubscriber salonId={profile.salon_id} /> : null}
        <DashboardShell userName={displayName} userRole={roleLabel} viewerRole={profile?.role ?? null}>
          {children}
        </DashboardShell>
      </>
    </EnabledModulesProvider>
  );
}
