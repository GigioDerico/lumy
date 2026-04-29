import type { SupabaseClient } from "@supabase/supabase-js";

import type {
  ImportDuplicateStrategy,
  ImportEntityType,
  ImportMessage,
  ImportRowStatus,
  ImportSessionSummary,
  NormalizedImportPayload,
  RawImportRow,
} from "../types";
import { normalizeNameKey } from "./normalizers";
import { normalizeImportRow } from "./schemas";

const ENTITY_ORDER: ImportEntityType[] = ["customers", "categories", "services", "packages"];

function emptySummary(): ImportSessionSummary {
  return {
    customers: { total: 0, valid: 0, warnings: 0, errors: 0, ignored: 0 },
    categories: { total: 0, valid: 0, warnings: 0, errors: 0, ignored: 0 },
    services: { total: 0, valid: 0, warnings: 0, errors: 0, ignored: 0 },
    packages: { total: 0, valid: 0, warnings: 0, errors: 0, ignored: 0 },
  };
}

export type PreviewRow = {
  entity_type: ImportEntityType;
  sheet_name: string;
  row_number: number;
  status: ImportRowStatus;
  payload: Record<string, unknown>;
  normalized_payload: NormalizedImportPayload | Record<string, never>;
  messages: ImportMessage[];
};

export function buildPreviewRows(rawRows: RawImportRow[]) {
  const summary = emptySummary();
  const previewRows: PreviewRow[] = [];
  let errorCount = 0;
  let warningCount = 0;

  for (const entityType of ENTITY_ORDER) {
    for (const row of rawRows.filter((item) => item.entityType === entityType)) {
      const result = normalizeImportRow(row.entityType, row.sheetName, row.rowNumber, row.payload);
      const messages = result.messages;
      const status: ImportRowStatus = result.success
        ? messages.some((m) => m.severity === "warning")
          ? "warning"
          : "valid"
        : "error";

      summary[row.entityType].total += 1;
      if (status === "error") summary[row.entityType].errors += 1;
      if (status === "warning") summary[row.entityType].warnings += 1;
      if (status === "valid") summary[row.entityType].valid += 1;
      errorCount += messages.filter((m) => m.severity === "error").length;
      warningCount += messages.filter((m) => m.severity === "warning").length;

      previewRows.push({
        entity_type: row.entityType,
        sheet_name: row.sheetName,
        row_number: row.rowNumber,
        status,
        payload: row.payload,
        normalized_payload: result.success ? result.data : {},
        messages,
      });
    }
  }

  return { previewRows, summary, errorCount, warningCount };
}

export async function createValidatedImportSession(input: {
  adminClient: SupabaseClient;
  salonId: string;
  userId: string;
  fileName: string;
  fileType: "xlsx" | "csv";
  entityType: ImportEntityType | null;
  duplicateStrategy: ImportDuplicateStrategy;
  rawRows: RawImportRow[];
}) {
  const { previewRows, summary, errorCount, warningCount } = buildPreviewRows(input.rawRows);
  const sessionStatus = errorCount > 0 ? "failed_validation" : "validated";

  const { data: session, error: sessionError } = await input.adminClient
    .from("import_sessions")
    .insert({
      salon_id: input.salonId,
      created_by: input.userId,
      file_name: input.fileName,
      file_type: input.fileType,
      entity_type: input.entityType,
      duplicate_strategy: input.duplicateStrategy,
      status: sessionStatus,
      summary,
      error_count: errorCount,
      warning_count: warningCount,
    })
    .select("id")
    .single<{ id: string }>();

  if (sessionError || !session) throw sessionError ?? new Error("missing_import_session");

  if (previewRows.length > 0) {
    const { error: rowsError } = await input.adminClient.from("import_session_rows").insert(
      previewRows.map((row) => ({
        session_id: session.id,
        entity_type: row.entity_type,
        sheet_name: row.sheet_name,
        row_number: row.row_number,
        status: row.status,
        payload: row.payload,
        normalized_payload: row.normalized_payload,
        messages: row.messages,
      }))
    );
    if (rowsError) throw rowsError;
  }

  return session.id;
}

export function makeNameMap<T extends { name: string }>(rows: T[]): Map<string, T> {
  return new Map(rows.map((row) => [normalizeNameKey(row.name), row]));
}
