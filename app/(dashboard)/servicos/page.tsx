// app/(dashboard)/servicos/page.tsx
import { redirect } from "next/navigation";

import { ServicesPage } from "@/features/catalog/services/components/services-page";
import { getViewerRole } from "@/lib/supabase/get-viewer-role";

export default async function Page() {
  const role = await getViewerRole();
  if (!role) redirect("/login");
  if (role === "receptionist" || role === "professional") redirect("/comandas");

  return <ServicesPage />;
}
