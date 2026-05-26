import { notFound } from "next/navigation";

import { assertModuleEnabled } from "@/lib/admin/enabled-modules";
import { getCurrentSalonId } from "@/lib/admin/current-salon-id";
import { EmployeePaymentsPage } from "@/features/employee-payments";

export default async function PagamentoRoutePage() {
  const salonId = await getCurrentSalonId();
  if (!salonId) notFound();
  await assertModuleEnabled(salonId, "pagamentos");

  return <EmployeePaymentsPage />;
}
