import { notFound, redirect } from "next/navigation";

import { createServerClient, createServiceRoleClient } from "@/lib/supabase/server";
import { getViewerRole } from "@/lib/supabase/get-viewer-role";
import { assertModuleEnabled } from "@/lib/admin/enabled-modules";
import { getCurrentSalonId } from "@/lib/admin/current-salon-id";
import { ValesPage } from "@/features/vales";

export default async function Page() {
  const role = await getViewerRole();
  if (!role) redirect("/login");
  if (role === "receptionist") redirect("/comandas");

  const salonId = await getCurrentSalonId();
  if (!salonId) notFound();
  await assertModuleEnabled(salonId, "vales");

  let lockedEmployeePublicId: number | undefined;
  let lockedEmployeeName: string | undefined;
  if (role === "professional") {
    const supabase = await createServerClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (user) {
      const admin = createServiceRoleClient();
      const { data: emp } = await admin
        .from("employees")
        .select("public_id, name")
        .eq("user_id", user.id)
        .eq("salon_id", salonId)
        .is("deleted_at", null)
        .maybeSingle<{ public_id: number; name: string }>();
      lockedEmployeePublicId = emp?.public_id ?? undefined;
      lockedEmployeeName = emp?.name ?? undefined;
    }
  }

  return (
    <ValesPage
      lockedEmployeePublicId={lockedEmployeePublicId}
      lockedEmployeeName={lockedEmployeeName}
    />
  );
}
