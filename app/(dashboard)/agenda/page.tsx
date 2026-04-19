import { Clock3, Scissors, UserCircle } from "lucide-react";

export default function AgendaPage() {
  return (
    <section className="mx-auto flex w-full max-w-5xl flex-col gap-6">
      <header>
        <h1 className="text-3xl font-semibold tracking-tight">Agenda</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Planejamento dos próximos atendimentos.
        </p>
      </header>

      <div className="rounded-3xl border border-border/70 bg-card shadow-sm">
        <div className="flex items-center justify-between border-b border-border/70 px-6 py-5">
          <h2 className="text-lg font-semibold">Próximos horários</h2>
          <button
            type="button"
            className="rounded-full border border-primary/30 px-4 py-2 text-xs font-semibold text-primary transition-colors hover:bg-primary/5"
          >
            Ver semana
          </button>
        </div>
        <ul className="divide-y divide-border/70 px-6">
          {[
            { time: "09:00", client: "Carla Menezes", service: "Corte + Escova" },
            { time: "10:30", client: "Fernanda Lima", service: "Coloração" },
            { time: "13:15", client: "Ana Luiza", service: "Manicure" },
          ].map((item) => (
            <li key={`${item.time}-${item.client}`} className="flex flex-wrap items-center gap-4 py-4">
              <p className="inline-flex min-w-[88px] items-center gap-2 text-sm font-semibold text-primary">
                <Clock3 className="size-4" />
                {item.time}
              </p>
              <p className="inline-flex min-w-[200px] items-center gap-2 text-sm font-medium">
                <UserCircle className="size-4 text-muted-foreground" />
                {item.client}
              </p>
              <p className="inline-flex items-center gap-2 text-sm text-muted-foreground">
                <Scissors className="size-4 text-primary/80" />
                {item.service}
              </p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
