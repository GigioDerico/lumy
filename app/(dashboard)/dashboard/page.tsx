import { ArrowUpRight, Calendar, Receipt, Scissors, Users } from "lucide-react";

export default function DashboardPage() {
  return (
    <section className="mx-auto flex w-full max-w-6xl flex-col gap-8">
      <header>
        <h1 className="text-3xl font-semibold tracking-tight">Visão geral</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Acompanhe os principais números do salão hoje.
        </p>
      </header>

      <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-4">
        {[
          {
            title: "Atendimentos",
            value: "18",
            trend: "+12%",
            subtitle: "vs. ontem",
            icon: Scissors,
          },
          {
            title: "Clientes do dia",
            value: "27",
            trend: "+8%",
            subtitle: "vs. ontem",
            icon: Users,
          },
          {
            title: "Receita",
            value: "R$ 4.820",
            trend: "+15%",
            subtitle: "vs. ontem",
            icon: Receipt,
          },
          {
            title: "Agendamentos",
            value: "34",
            trend: "+6%",
            subtitle: "nesta semana",
            icon: Calendar,
          },
        ].map((item) => (
          <article
            key={item.title}
            className="rounded-3xl border border-border/70 bg-card p-6 shadow-sm transition-shadow hover:shadow-md"
          >
            <div className="flex items-center justify-between">
              <p className="text-sm text-muted-foreground">{item.title}</p>
              <span className="flex size-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <item.icon className="size-4" />
              </span>
            </div>
            <p className="mt-4 text-3xl font-semibold tracking-tight">{item.value}</p>
            <p className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-[#16A34A]">
              <ArrowUpRight className="size-3.5" />
              {item.trend}
              <span className="font-normal text-muted-foreground">{item.subtitle}</span>
            </p>
          </article>
        ))}
      </div>
    </section>
  );
}
