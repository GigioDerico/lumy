import { ServicesManagement } from "@/features/services";

export default function ServicesPage() {
  return (
    <section className="mx-auto flex w-full max-w-6xl flex-col gap-6">
      <header>
        <h1 className="text-3xl font-semibold tracking-tight">Serviços</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Crie categorias e serviços para organizar seu catálogo.
        </p>
      </header>

      <ServicesManagement />
    </section>
  );
}
