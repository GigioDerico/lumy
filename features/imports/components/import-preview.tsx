"use client";

import { AlertTriangle, CheckCircle2 } from "lucide-react";
import { useState } from "react";

import type { ImportSessionDetail, ImportSessionRow } from "../types";

type PreviewTab = "invalid" | "valid" | "warning";
const previewRowsLimit = 80;

export function buildImportPreviewGroups(rows: ImportSessionDetail["rows"]) {
  const invalidRows = rows.filter((row) => row.status === "error");
  const validRows = rows.filter((row) => row.status === "valid");
  const warningRows = rows.filter((row) => row.status === "warning");

  const defaultTab: PreviewTab =
    invalidRows.length > 0 ? "invalid" : validRows.length > 0 ? "valid" : warningRows.length > 0 ? "warning" : "valid";

  return {
    totalCount: rows.length,
    validRows,
    invalidRows,
    warningRows,
    defaultTab,
  };
}

export function buildImportPreviewTabs(groups: ReturnType<typeof buildImportPreviewGroups>) {
  const tabs: Array<{ id: PreviewTab; label: string; count: number }> = [];

  if (groups.invalidRows.length > 0) {
    tabs.push({ id: "invalid", label: "Nao validas", count: groups.invalidRows.length });
  }

  if (groups.validRows.length > 0 || (tabs.length === 0 && groups.warningRows.length === 0)) {
    tabs.push({ id: "valid", label: "Validas", count: groups.validRows.length });
  }

  if (groups.warningRows.length > 0) {
    tabs.push({ id: "warning", label: "Avisos", count: groups.warningRows.length });
  }

  return tabs;
}

export function buildVisibleImportPreviewRows(rows: ImportSessionDetail["rows"], limit = previewRowsLimit) {
  return {
    rows: rows.slice(0, limit),
    totalCount: rows.length,
    isTruncated: rows.length > limit,
  };
}

function SummaryCard({
  label,
  value,
  tone,
}: {
  label: string;
  value: number;
  tone: "neutral" | "success" | "danger" | "warning";
}) {
  const toneClasses = {
    neutral: "border-border bg-background text-foreground",
    success: "border-emerald-200 bg-emerald-50 text-emerald-700",
    danger: "border-destructive/30 bg-destructive/10 text-destructive",
    warning: "border-amber-200 bg-amber-50 text-amber-700",
  } as const;

  return (
    <div className={`rounded-xl border p-4 ${toneClasses[tone]}`}>
      <p className="text-sm font-semibold">{label}</p>
      <p className="mt-2 text-2xl font-semibold">{value}</p>
    </div>
  );
}

type Props = {
  session: ImportSessionDetail;
  onConfirmed: () => void;
};

export function ImportPreview({ session, onConfirmed }: Props) {
  const groups = buildImportPreviewGroups(session.rows);
  const previewTabs = buildImportPreviewTabs(groups);
  const previewKey = `${session.id}:${groups.defaultTab}:${previewTabs.map((tab) => tab.id).join(",")}`;

  return (
    <ImportPreviewContent
      key={previewKey}
      groups={groups}
      onConfirmed={onConfirmed}
      previewTabs={previewTabs}
      session={session}
    />
  );
}

function ImportPreviewContent({
  groups,
  onConfirmed,
  previewTabs,
  session,
}: Props & {
  groups: ReturnType<typeof buildImportPreviewGroups>;
  previewTabs: ReturnType<typeof buildImportPreviewTabs>;
}) {
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<PreviewTab>(groups.defaultTab);
  const hasErrors = groups.invalidRows.length > 0 || session.status === "failed_validation";
  const activeRows =
    activeTab === "invalid" ? groups.invalidRows : activeTab === "warning" ? groups.warningRows : groups.validRows;
  const visibleRows = buildVisibleImportPreviewRows(activeRows);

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
        <div className="min-w-0">
          <h2 className="text-lg font-semibold tracking-tight">Previa da importacao</h2>
          <p className="mt-1 break-words text-sm text-muted-foreground">Arquivo: {session.file_name}</p>
        </div>
        <span className="w-fit rounded-full bg-muted px-3 py-1 text-xs font-semibold text-muted-foreground">{session.status}</span>
      </div>

      <div className="mt-5 grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-4">
        <SummaryCard label="Total de linhas" value={groups.totalCount} tone="neutral" />
        <SummaryCard label="Linhas validas" value={groups.validRows.length} tone="success" />
        <SummaryCard label="Nao validas" value={groups.invalidRows.length} tone="danger" />
        <SummaryCard label="Avisos" value={groups.warningRows.length} tone="warning" />
      </div>

      <div className="mt-5 flex flex-col gap-2 sm:flex-row" aria-label="Filtros de linhas da importacao">
        {previewTabs.map((tab) => (
          <PreviewTabButton
            key={tab.id}
            active={activeTab === tab.id}
            count={tab.count}
            label={tab.label}
            onClick={() => setActiveTab(tab.id)}
          />
        ))}
      </div>

      <div className="mt-5 grid gap-3">
        {visibleRows.rows.length > 0 ? (
          visibleRows.rows.map((row) => <PreviewRowCard key={row.id} row={row} />)
        ) : (
          <p className="rounded-xl border border-dashed border-border bg-background px-4 py-6 text-sm text-muted-foreground">
            Nenhuma linha encontrada para este filtro.
          </p>
        )}
      </div>

      {visibleRows.isTruncated && (
        <p className="mt-3 text-sm text-muted-foreground">
          Mostrando {visibleRows.rows.length} de {visibleRows.totalCount} linhas nesta categoria.
        </p>
      )}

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

function PreviewTabButton({
  active,
  count,
  label,
  onClick,
}: {
  active: boolean;
  count: number;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`min-h-11 w-full rounded-xl border px-4 py-2 text-sm font-semibold transition-colors sm:w-auto sm:flex-1 ${
        active
          ? "border-primary bg-primary text-primary-foreground"
          : "border-border bg-background text-muted-foreground hover:bg-muted"
      }`}
    >
      {label} ({count})
    </button>
  );
}

function PreviewRowCard({ row }: { row: ImportSessionRow }) {
  const isInvalid = row.status === "error";
  const isWarning = row.status === "warning";
  const statusLabel = isInvalid ? "Nao valida" : isWarning ? "Aviso" : "Valida";

  return (
    <article className="rounded-xl border border-border bg-background p-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <p className="break-words text-sm font-semibold">
            {row.sheet_name} · linha {row.row_number}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">Status: {statusLabel}</p>
        </div>
        {isInvalid || isWarning ? (
          <AlertTriangle className={`size-5 shrink-0 ${isInvalid ? "text-destructive" : "text-amber-600"}`} aria-hidden="true" />
        ) : (
          <CheckCircle2 className="size-5 shrink-0 text-emerald-600" aria-hidden="true" />
        )}
      </div>

      {row.messages.length > 0 && (
        <ul className="mt-3 grid gap-2">
          {row.messages.map((message, index) => (
            <li key={`${row.id}-${index}`} className="break-words rounded-xl bg-muted px-3 py-2 text-sm text-muted-foreground">
              <span className="font-semibold text-foreground">{message.field}:</span> {message.reason}
            </li>
          ))}
        </ul>
      )}

      <details className="mt-3 rounded-xl border border-border">
        <summary className="flex min-h-11 cursor-pointer items-center px-3 py-2 text-sm font-semibold">
          Dados normalizados
        </summary>
        <pre className="max-w-full overflow-x-auto whitespace-pre-wrap break-words border-t border-border p-3 text-xs text-muted-foreground">
          {JSON.stringify(row.normalized_payload, null, 2)}
        </pre>
      </details>
    </article>
  );
}
