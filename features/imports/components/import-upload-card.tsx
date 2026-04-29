"use client";

import { Upload } from "lucide-react";
import { useRef, useState } from "react";

import type { ImportDuplicateStrategy, ImportEntityType } from "../types";

type Props = {
  isUploading: boolean;
  onUploaded: (sessionId: string) => void;
};

export function ImportUploadCard({ isUploading, onUploaded }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [duplicateStrategy, setDuplicateStrategy] = useState<ImportDuplicateStrategy>("block");
  const [entityType, setEntityType] = useState<ImportEntityType>("customers");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const submit = async () => {
    if (!file) {
      setError("Selecione um arquivo CSV ou Excel.");
      return;
    }
    setSubmitting(true);
    setError(null);
    const formData = new FormData();
    formData.append("file", file);
    formData.append("duplicateStrategy", duplicateStrategy);
    if (file.name.toLowerCase().endsWith(".csv")) formData.append("entityType", entityType);

    const response = await fetch("/api/imports/sessions", { method: "POST", body: formData });
    const payload = await response.json().catch(() => ({}));
    setSubmitting(false);
    if (!response.ok) {
      setError(payload.error ?? "Nao foi possivel validar o arquivo.");
      return;
    }
    onUploaded(payload.id as string);
  };

  return (
    <section className="rounded-2xl border border-border bg-card p-4 shadow-sm md:p-6">
      <div className="flex items-start gap-3">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
          <Upload className="size-5" />
        </span>
        <div>
          <h2 className="text-lg font-semibold tracking-tight">Enviar arquivo</h2>
          <p className="mt-1 text-sm text-muted-foreground">Use o modelo Excel ou envie CSV por tipo de dado.</p>
        </div>
      </div>

      <div className="mt-5 grid gap-4">
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="flex min-h-32 w-full flex-col items-center justify-center rounded-2xl border border-dashed border-primary/40 bg-primary/5 px-4 py-6 text-center transition-colors hover:bg-primary/10"
        >
          <span className="text-sm font-semibold text-primary">Selecionar CSV ou Excel</span>
          <span className="mt-1 text-xs text-muted-foreground">.xlsx ate 5MB ou .csv por aba</span>
          {file && <span className="mt-3 max-w-full truncate rounded-full bg-background px-3 py-1 text-xs text-foreground">{file.name}</span>}
        </button>
        <input
          ref={inputRef}
          type="file"
          accept=".xlsx,.csv"
          className="hidden"
          onChange={(event) => setFile(event.target.files?.[0] ?? null)}
        />

        <label className="grid gap-2 text-sm font-medium">
          Regra para duplicados
          <select
            value={duplicateStrategy}
            onChange={(event) => setDuplicateStrategy(event.target.value as ImportDuplicateStrategy)}
            className="min-h-11 rounded-full border border-border bg-background px-4 text-sm"
          >
            <option value="block">Bloquear importacao</option>
            <option value="ignore">Ignorar duplicados</option>
            <option value="update">Atualizar duplicados</option>
          </select>
        </label>

        {file?.name.toLowerCase().endsWith(".csv") && (
          <label className="grid gap-2 text-sm font-medium">
            Tipo do CSV
            <select
              value={entityType}
              onChange={(event) => setEntityType(event.target.value as ImportEntityType)}
              className="min-h-11 rounded-full border border-border bg-background px-4 text-sm"
            >
              <option value="customers">Clientes</option>
              <option value="categories">Categorias</option>
              <option value="services">Servicos</option>
              <option value="packages">Pacotes</option>
            </select>
          </label>
        )}

        {error && <p className="rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>}

        <button
          type="button"
          onClick={submit}
          disabled={isUploading || submitting}
          className="min-h-11 rounded-full bg-primary px-5 py-2 text-sm font-semibold text-primary-foreground transition-opacity disabled:cursor-not-allowed disabled:opacity-60 md:w-fit"
        >
          {submitting ? "Validando..." : "Validar arquivo"}
        </button>
      </div>
    </section>
  );
}
