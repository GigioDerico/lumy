import { redirect } from "next/navigation";
import { getViewerRole } from "@/lib/supabase/get-viewer-role";
import { CaixaPage } from "@/features/caixa";

export default async function CaixaRoutePage() {
  const role = await getViewerRole();
  if (!role) redirect("/login");
  if (role === "professional") redirect("/pagamento");

  return <CaixaPage />;
}
