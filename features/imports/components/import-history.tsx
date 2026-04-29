"use client";

import { useImportHistory } from "../hooks/use-import-history";

export function ImportHistory() {
  const { data, isLoading } = useImportHistory();

  return (
    <section className="rounded-2xl border border-border bg-card p-4 shadow-sm md:p-6">
      <h2 className="text-lg font-semibold tracking-tight">Historico</h2>
      {isLoading && <p className="mt-3 text-sm text-muted-foreground">Carregando historico...</p>}
      <div className="mt-4 grid gap-3">
        {(data?.imports ?? []).map((item) => (
          <article key={item.id} className="rounded-2xl border border-border bg-background p-4">
            <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold">{item.file_name}</p>
                <p className="text-xs text-muted-foreground">{new Date(item.created_at).toLocaleString("pt-BR")}</p>
              </div>
              <span className="w-fit rounded-full bg-muted px-3 py-1 text-xs font-semibold text-muted-foreground">{item.status}</span>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2 text-xs text-muted-foreground md:grid-cols-4">
              <span>Criados: {item.created_count}</span>
              <span>Atualizados: {item.updated_count}</span>
              <span>Ignorados: {item.ignored_count}</span>
              <span>Erros: {item.error_count}</span>
            </div>
          </article>
        ))}
        {!isLoading && (data?.imports ?? []).length === 0 && <p className="text-sm text-muted-foreground">Nenhuma importacao realizada ainda.</p>}
      </div>
    </section>
  );
}
