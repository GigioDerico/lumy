import { redirect } from "next/navigation";

import { UsersManagement } from "@/features/users";
import { getViewerRole } from "@/lib/supabase/get-viewer-role";

export default async function UsuariosPage() {
  const viewerRole = await getViewerRole();

  if (viewerRole !== "admin") {
    redirect("/dashboard");
  }

  return (
    <section className="mx-auto flex w-full max-w-4xl flex-col gap-4 md:gap-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">Usuários</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Gerencie os membros da equipe e suas permissões de acesso.
        </p>
      </header>

      <UsersManagement viewerRole={viewerRole} />
    </section>
  );
}
