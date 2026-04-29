import { redirect } from "next/navigation";

import { ImportDataPage } from "@/features/imports";
import { getViewerRole } from "@/lib/supabase/get-viewer-role";

export default async function ImportarDadosPage() {
  const viewerRole = await getViewerRole();

  if (viewerRole !== "admin") {
    redirect("/dashboard");
  }

  return <ImportDataPage />;
}
