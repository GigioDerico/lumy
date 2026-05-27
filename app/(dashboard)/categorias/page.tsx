// app/(dashboard)/categorias/page.tsx
import { redirect } from "next/navigation";

import { CategoriesPage } from "@/features/catalog/categories/components/categories-page";
import { getViewerRole } from "@/lib/supabase/get-viewer-role";

export default async function Page() {
  const role = await getViewerRole();
  if (!role) redirect("/login");
  if (role === "receptionist" || role === "professional") redirect("/comandas");

  return <CategoriesPage />;
}
