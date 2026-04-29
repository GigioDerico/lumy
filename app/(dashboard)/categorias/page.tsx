// app/(dashboard)/categorias/page.tsx
import { redirect } from "next/navigation";

import { createServerClient } from "@/lib/supabase/server";
import { CategoriesPage } from "@/features/catalog/categories/components/categories-page";

export default async function Page() {
  const supabase = await createServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  return <CategoriesPage />;
}
