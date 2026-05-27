// app/(dashboard)/pacotes/page.tsx
import { notFound, redirect } from "next/navigation";

import { getViewerRole } from "@/lib/supabase/get-viewer-role";
import { assertModuleEnabled } from "@/lib/admin/enabled-modules";
import { getCurrentSalonId } from "@/lib/admin/current-salon-id";
import { PackagesPage } from "@/features/catalog/packages/components/packages-page";

export default async function Page() {
  const role = await getViewerRole();
  if (!role) redirect("/login");
  if (role === "receptionist" || role === "professional") redirect("/comandas");

  const salonId = await getCurrentSalonId();
  if (!salonId) notFound();
  await assertModuleEnabled(salonId, "pacotes");

  return <PackagesPage />;
}
