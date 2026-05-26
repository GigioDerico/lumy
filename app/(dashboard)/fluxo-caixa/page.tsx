// app/(dashboard)/fluxo-caixa/page.tsx
import { notFound, redirect } from "next/navigation";

import { createServerClient } from "@/lib/supabase/server";
import { assertModuleEnabled } from "@/lib/admin/enabled-modules";
import { getCurrentSalonId } from "@/lib/admin/current-salon-id";
import { FluxoCaixaPage } from "@/features/fluxo-caixa";

export default async function Page() {
  const supabase = await createServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const salonId = await getCurrentSalonId();
  if (!salonId) notFound();
  await assertModuleEnabled(salonId, "fluxo-caixa");

  return <FluxoCaixaPage />;
}
