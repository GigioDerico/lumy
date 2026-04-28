// app/(dashboard)/fluxo-caixa/page.tsx
import { redirect } from "next/navigation";

import { createServerClient } from "@/lib/supabase/server";
import { FluxoCaixaPage } from "@/features/fluxo-caixa";

export default async function Page() {
  const supabase = await createServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  return <FluxoCaixaPage />;
}
