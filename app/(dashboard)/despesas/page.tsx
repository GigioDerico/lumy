import { redirect } from "next/navigation";

import { createServerClient } from "@/lib/supabase/server";
import { DespesasPage } from "@/features/despesas";

export default async function Page() {
  const supabase = await createServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  return <DespesasPage />;
}
