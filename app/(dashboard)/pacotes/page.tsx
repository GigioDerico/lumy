// app/(dashboard)/pacotes/page.tsx
import { redirect } from "next/navigation";

import { createServerClient } from "@/lib/supabase/server";
import { PackagesPage } from "@/features/catalog/packages/components/packages-page";

export default async function Page() {
  const supabase = await createServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  return <PackagesPage />;
}
