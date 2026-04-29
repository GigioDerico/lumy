"use client";

import { AlertTriangle, CheckCircle2 } from "lucide-react";
import { useState } from "react";

import type { ImportSessionDetail } from "../types";

const labels = { customers: "Clientes", categories: "Categorias", services: "Servicos", packages: "Pacotes" } as const;

type Props = {
  session: ImportSessionDetail;
  onConfirmed: () => void;
};

export function ImportPreview({ session, onConfirmed }: Props) {
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const hasErrors = session.error_count > 0 || session.status === "failed_validation";

  const confirm = async () => {
    setConfirming(true);
    setError(null);
    const response = await fetch(`/api/imports/sessions/${session.id}/confirm`, { method: "POST" });
    const payload = await response.json().catch(() => ({}));
    setConfirming(false);
    if (!response.ok) {
      setError(payload.error ?? "Nao foi possivel confirmar a importacao.");
      return;
    }
    onConfirmed();
  };

  return (
    <section className="rounded-2xl border border-border bg-card p-4 shadow-sm md:p-6">
      <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
        <div>
          <h2 className="text-lg font-semibold tracking-tight">Previa da importacao</h2>
          <p className="mt-1 text-sm text-muted-foreground">Arquivo: {session.file_name}</p>
        </div>
        <span className="w-fit rounded-full bg-muted px-3 py-1 text-xs font-semibold text-muted-foreground">{session.status}</span>
      </div>

      <div className="mt-5 grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-4">
        {Object.entries(labels).map(([key, label]) => {
          const item = session.summary[key as keyof typeof labels];
          return (
            <div key={key} className="rounded-2xl border border-border bg-background p-4">
              <p className="text-sm font-semibold">{label}</p>
              <p className="mt-2 text-2xl font-semibold">{item?.total ?? 0}</p>
              <p className="mt-1 text-xs text-muted-foreground">{item?.errors ?? 0} erros · {item?.warnings ?? 0} avisos</p>
            </div>
          );
        })}
      </div>

      <div className="mt-5 grid gap-3">
        {session.rows.slice(0, 80).map((row) => (
          <article key={row.id} className="rounded-2xl border border-border bg-background p-4">
            <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
              <div>
                <p className="text-sm font-semibold">{row.sheet_name} · linha {row.row_number}</p>
                <p className="text-xs text-muted-foreground">Status: {row.status}</p>
              </div>
              {row.status === "error" ? <AlertTriangle className="size-5 text-destructive" /> : <CheckCircle2 className="size-5 text-emerald-600" />}
            </div>
            {row.messages.length > 0 && (
              <ul className="mt-3 grid gap-2">
                {row.messages.map((message, index) => (
                  <li key={`${row.id}-${index}`} className="rounded-xl bg-muted px-3 py-2 text-sm text-muted-foreground">
                    {message.field}: {message.reason}
                  </li>
                ))}
              </ul>
            )}
          </article>
        ))}
      </div>

      {error && <p className="mt-4 rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>}

      <button
        type="button"
        onClick={confirm}
        disabled={hasErrors || confirming || session.status === "confirmed"}
        className="mt-5 min-h-11 w-full rounded-full bg-primary px-5 py-2 text-sm font-semibold text-primary-foreground transition-opacity disabled:cursor-not-allowed disabled:opacity-60 md:w-fit"
      >
        {confirming ? "Confirmando..." : session.status === "confirmed" ? "Importacao confirmada" : "Confirmar importacao"}
      </button>
    </section>
  );
}
