import { EmployeesList } from "@/features/employees";
import { getViewerRole } from "@/lib/supabase/get-viewer-role";

export default async function FuncionariosPage() {
  const viewerRole = await getViewerRole();

  return (
    <section className="mx-auto flex w-full max-w-6xl flex-col gap-6">
      <header>
        <h1 className="text-3xl font-semibold tracking-tight">Funcionários</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Gerencie a equipe do salão e acompanhe o desempenho.
        </p>
      </header>

      <EmployeesList viewerRole={viewerRole} />
    </section>
  );
}
