"use client";

import { CircleDollarSign, ClipboardList, Users } from "lucide-react";

import { NewCommandDialog, OpenCommandsList, useOpenCommands } from "@/features/commands";

function RecepcaoKpis() {
  const { data } = useOpenCommands();

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <article className="rounded-3xl border border-border/70 bg-card p-6 shadow-sm">
        <p className="text-xs font-semibold tracking-[0.08em] text-muted-foreground uppercase">
          Aberta
        </p>
        <p className="mt-2 inline-flex items-center gap-2 text-3xl font-semibold tracking-tight">
          <ClipboardList className="size-6 text-primary" />
          {data?.count ?? "—"}
        </p>
        <p className="mt-2 text-sm text-muted-foreground">Comandas aguardando atendimento</p>
      </article>

      <article className="rounded-3xl border border-border/70 bg-card p-6 shadow-sm">
        <p className="text-xs font-semibold tracking-[0.08em] text-muted-foreground uppercase">
          Em atendimento
        </p>
        <p className="mt-2 inline-flex items-center gap-2 text-3xl font-semibold tracking-tight">
          <Users className="size-6 text-primary" />
          —
        </p>
        <p className="mt-2 text-sm text-muted-foreground">Clientes no salão neste momento</p>
      </article>

      <article className="rounded-3xl border border-border/70 bg-card p-6 shadow-sm">
        <p className="text-xs font-semibold tracking-[0.08em] text-muted-foreground uppercase">
          Total estimado
        </p>
        <p className="mt-2 inline-flex items-center gap-2 text-3xl font-semibold tracking-tight">
          <CircleDollarSign className="size-6 text-primary" />
          —
        </p>
        <p className="mt-2 text-sm text-muted-foreground">Valor previsto das comandas abertas</p>
      </article>
    </div>
  );
}

export default function RecepcaoPage() {
  return (
    <section className="mx-auto flex w-full max-w-6xl flex-col gap-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">Recepção</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Acompanhe comandas abertas e fluxo do atendimento.
          </p>
        </div>
        <NewCommandDialog />
      </header>

      <RecepcaoKpis />
      <OpenCommandsList />
    </section>
  );
}
