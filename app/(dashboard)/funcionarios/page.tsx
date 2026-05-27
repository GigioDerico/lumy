import { redirect } from "next/navigation";

import { EmployeesList } from "@/features/employees";
import { getViewerRole } from "@/lib/supabase/get-viewer-role";

export default async function FuncionariosPage() {
  const role = await getViewerRole();
  if (role === "receptionist" || role === "professional") redirect("/comandas");
  return (
    <section className="mx-auto flex w-full max-w-6xl flex-col gap-4 md:gap-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">Colaboradores</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Consulte os dados da equipe do salão e acompanhe o desempenho.
        </p>
      </header>

      <EmployeesList />
    </section>
  );
}
