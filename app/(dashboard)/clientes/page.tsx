import { CustomersList } from "@/features/customers";
import { getViewerRole } from "@/lib/supabase/get-viewer-role";

export default async function ClientesPage() {
  const viewerRole = await getViewerRole();

  return (
    <section className="mx-auto flex w-full max-w-6xl flex-col gap-4 md:gap-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">Clientes</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Gerencie a base de clientes do estabelecimento.
        </p>
      </header>

      <CustomersList viewerRole={viewerRole} />
    </section>
  );
}
