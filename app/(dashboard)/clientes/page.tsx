import { CustomersList } from "@/features/customers";

export default function ClientesPage() {
  return (
    <section className="mx-auto flex w-full max-w-6xl flex-col gap-6">
      <header>
        <h1 className="text-3xl font-semibold tracking-tight">Clientes</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Gerencie a base de clientes do salão.
        </p>
      </header>

      <CustomersList />
    </section>
  );
}
