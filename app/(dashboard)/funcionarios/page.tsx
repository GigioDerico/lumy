import { EmployeesList } from "@/features/employees";

export default function FuncionariosPage() {
  return (
    <section className="mx-auto flex w-full max-w-6xl flex-col gap-6">
      <header>
        <h1 className="text-3xl font-semibold tracking-tight">Funcionários</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Gerencie a equipe do salão e acompanhe o desempenho.
        </p>
      </header>

      <EmployeesList />
    </section>
  );
}
