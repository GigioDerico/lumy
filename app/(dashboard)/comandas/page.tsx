import { redirect } from "next/navigation";

import { createServerClient, createServiceRoleClient } from "@/lib/supabase/server";
import { ComandasPage } from "@/features/comandas";

export default async function Page() {
  const supabase = await createServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const adminClient = createServiceRoleClient();
  const { data: profile } = await adminClient
    .from("profiles")
    .select("salon_id, role")
    .eq("user_id", user.id)
    .maybeSingle<{ salon_id: string; role: "admin" | "professional" | "receptionist" }>();

  if (!profile?.salon_id) {
    redirect("/login");
  }

  return (
    <ComandasPage
      salonId={profile.salon_id}
      viewerRole={profile.role ?? "professional"}
    />
  );
}
