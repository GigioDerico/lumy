import { AppointmentsFullList } from "@/features/appointments";
import { getViewerRole } from "@/lib/supabase/get-viewer-role";

export default async function AgendaPage() {
  const viewerRole = await getViewerRole();

  return (
    <section className="mx-auto flex w-full max-w-5xl flex-col gap-6">
      <header>
        <h1 className="text-3xl font-semibold tracking-tight">Agenda</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Planejamento dos próximos atendimentos.
        </p>
      </header>
      <AppointmentsFullList viewerRole={viewerRole} />
    </section>
  );
}
