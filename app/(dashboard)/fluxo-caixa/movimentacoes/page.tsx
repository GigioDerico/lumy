// app/(dashboard)/fluxo-caixa/movimentacoes/page.tsx
import { redirect } from "next/navigation";

import { createServerClient } from "@/lib/supabase/server";
import { MovimentacoesPage } from "@/features/fluxo-caixa";

export default async function Page() {
  const supabase = await createServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  return <MovimentacoesPage />;
}
