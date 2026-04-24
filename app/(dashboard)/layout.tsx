import { redirect } from "next/navigation";

import { DashboardShell } from "@/components/lumy/dashboard-shell";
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
    .select("name, role")
    .eq("user_id", user.id)
    .maybeSingle<{ name: string; role: "admin" | "professional" | "receptionist" }>();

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

  return (
    <DashboardShell userName={displayName} userRole={roleLabel} viewerRole={profile?.role ?? null}>
      {children}
    </DashboardShell>
  );
}
