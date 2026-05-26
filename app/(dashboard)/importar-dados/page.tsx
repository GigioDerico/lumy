import { notFound, redirect } from "next/navigation";

import { ImportDataPage } from "@/features/imports";
import { getViewerRole } from "@/lib/supabase/get-viewer-role";
import { assertModuleEnabled } from "@/lib/admin/enabled-modules";
import { getCurrentSalonId } from "@/lib/admin/current-salon-id";

export default async function ImportarDadosPage() {
  const viewerRole = await getViewerRole();

  if (viewerRole !== "admin") {
    redirect("/dashboard");
  }

  const salonId = await getCurrentSalonId();
  if (!salonId) notFound();
  await assertModuleEnabled(salonId, "importacao");

  return <ImportDataPage />;
}
