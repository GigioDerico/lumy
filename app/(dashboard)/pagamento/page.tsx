import { notFound, redirect } from "next/navigation";

import { getViewerRole } from "@/lib/supabase/get-viewer-role";
import { assertModuleEnabled } from "@/lib/admin/enabled-modules";
import { getCurrentSalonId } from "@/lib/admin/current-salon-id";
import { EmployeePaymentsPage } from "@/features/employee-payments";

export default async function PagamentoRoutePage() {
  const role = await getViewerRole();
  if (!role) redirect("/login");
  if (role === "receptionist") redirect("/comandas");

  const salonId = await getCurrentSalonId();
  if (!salonId) notFound();
  await assertModuleEnabled(salonId, "pagamentos");

  return <EmployeePaymentsPage />;
}
