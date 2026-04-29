"use client";

import { Download } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { useImportSession } from "../hooks/use-import-session";
import { ImportHistory } from "./import-history";
import { ImportPreview } from "./import-preview";
import { ImportStepsCard } from "./import-steps-card";
import { ImportUploadCard } from "./import-upload-card";

export function ImportDataPage() {
  const queryClient = useQueryClient();
  const [sessionId, setSessionId] = useState<string | null>(null);
  const session = useImportSession(sessionId);

  const refreshAfterConfirm = () => {
    void queryClient.invalidateQueries({ queryKey: ["import-history"] });
    void queryClient.invalidateQueries({ queryKey: ["import-session", sessionId] });
  };

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-4 md:gap-6">
      <header className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">Importar dados</h1>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">Traga clientes, categorias, servicos e pacotes por CSV ou Excel com validacao antes de gravar.</p>
        </div>
        <a
          href="/api/imports/template"
          className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full border border-border bg-card px-5 py-2 text-sm font-semibold transition-colors hover:bg-muted md:w-auto"
        >
          <Download className="size-4" />
          Baixar modelo Excel
        </a>
      </header>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
        <ImportUploadCard isUploading={session.isFetching} onUploaded={setSessionId} />
        <ImportStepsCard />
      </div>

      {session.isFetching && <p className="rounded-2xl border border-border bg-card p-4 text-sm text-muted-foreground">Carregando previa...</p>}
      {session.data && <ImportPreview session={session.data} onConfirmed={refreshAfterConfirm} />}
      <ImportHistory />
    </div>
  );
}
