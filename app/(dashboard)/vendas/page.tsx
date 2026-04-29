import { redirect } from "next/navigation";
import { createServerClient } from "@/lib/supabase/server";
import { VendasPage } from "@/features/vendas";

export default async function Page() {
  const supabase = await createServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  return <VendasPage />;
}
