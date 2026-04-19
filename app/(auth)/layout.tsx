import { Calendar, Receipt, Scissors, Sparkles } from "lucide-react";

export default function AuthLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-4 py-10">
      <div className="grid w-full max-w-5xl gap-6 lg:grid-cols-[1.15fr_0.85fr]">
        <section className="hidden rounded-3xl border border-border/80 bg-card p-10 shadow-sm lg:flex lg:flex-col">
          <div className="mb-8 flex items-center gap-3">
            <span className="flex size-10 items-center justify-center rounded-md bg-primary text-primary-foreground">
              <Sparkles className="size-5" />
            </span>
            <div>
              <p className="text-xl font-bold tracking-tight">Lumy</p>
              <p className="text-sm text-muted-foreground">Gestão para salões e estúdios</p>
            </div>
          </div>

          <h1 className="text-3xl font-semibold leading-tight tracking-tight">
            Operação do salão com visual premium e rotina simples.
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
            Acesse sua conta para acompanhar agenda, comandas e caixa em um só lugar.
          </p>

          <div className="mt-8 space-y-3">
            <div className="flex items-center gap-3 rounded-2xl border border-border/70 bg-muted/40 px-4 py-3">
              <Calendar className="size-4 text-primary" />
              <span className="text-sm font-medium">Agenda organizada por equipe</span>
            </div>
            <div className="flex items-center gap-3 rounded-2xl border border-border/70 bg-muted/40 px-4 py-3">
              <Scissors className="size-4 text-primary" />
              <span className="text-sm font-medium">Comandas em tempo real no atendimento</span>
            </div>
            <div className="flex items-center gap-3 rounded-2xl border border-border/70 bg-muted/40 px-4 py-3">
              <Receipt className="size-4 text-primary" />
              <span className="text-sm font-medium">Visão financeira clara no dia a dia</span>
            </div>
          </div>
        </section>

        <section className="rounded-3xl border border-border/80 bg-card p-8 shadow-sm sm:p-10">
          {children}
        </section>
      </div>
    </main>
  );
}
