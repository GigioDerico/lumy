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

  // public_id do colaborador vinculado ao usuário (restringe ações do profissional)
  const { data: ownEmployee } = await adminClient
    .from("employees")
    .select("public_id")
    .eq("user_id", user.id)
    .eq("salon_id", profile.salon_id)
    .is("deleted_at", null)
    .maybeSingle<{ public_id: number }>();

  return (
    <ComandasPage
      salonId={profile.salon_id}
      viewerRole={profile.role ?? "professional"}
      viewerEmployeeId={ownEmployee?.public_id ?? null}
    />
  );
}
