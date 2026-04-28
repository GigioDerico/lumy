// app/(dashboard)/servicos/page.tsx
import { redirect } from "next/navigation";

import { createServerClient } from "@/lib/supabase/server";
import { ServicesPage } from "@/features/catalog/services/components/services-page";

export default async function Page() {
  const supabase = await createServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  return <ServicesPage />;
}
