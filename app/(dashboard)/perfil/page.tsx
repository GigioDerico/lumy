import { redirect } from "next/navigation";

import { createServerClient, createServiceRoleClient } from "@/lib/supabase/server";

import { PerfilPage } from "./_components/perfil-page";

export default async function PerfilRoute() {
  const supabase = await createServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const admin = createServiceRoleClient();

  const { data: profile } = await admin
    .from("profiles")
    .select("name, role, salon_id, avatar_url, is_platform_admin")
    .eq("user_id", user.id)
    .maybeSingle<{
      name: string;
      role: "admin" | "professional" | "receptionist";
      salon_id: string;
      avatar_url: string | null;
      is_platform_admin: boolean;
    }>();

  if (!profile) {
    redirect("/login");
  }

  let salon: { id: string; name: string; createdAt: string; professionalServicePricesVisible: boolean } | null = null;

  let hasPlan = false;

  if (profile.role === "admin") {
    const { data: salonData } = await admin
      .from("salons")
      .select("name, created_at, plan_id, professional_service_prices_visible")
      .eq("id", profile.salon_id)
      .maybeSingle<{ name: string; created_at: string; plan_id: string | null; professional_service_prices_visible: boolean }>();

    if (salonData) {
      salon = { id: profile.salon_id, name: salonData.name, createdAt: salonData.created_at, professionalServicePricesVisible: salonData.professional_service_prices_visible === true };
      hasPlan = salonData.plan_id !== null;
    }
  } else {
    const { data: salonData } = await admin
      .from("salons")
      .select("created_at")
      .eq("id", profile.salon_id)
      .maybeSingle<{ created_at: string }>();

    if (salonData) {
      salon = { id: profile.salon_id, name: "", createdAt: salonData.created_at, professionalServicePricesVisible: false };
    }
  }

  return (
    <PerfilPage
      userId={user.id}
      name={profile.name}
      email={user.email ?? ""}
      avatarUrl={profile.avatar_url}
      role={profile.role}
      salon={salon}
      hasPlan={hasPlan}
      isPlatformAdmin={profile.is_platform_admin ?? false}
    />
  );
}
