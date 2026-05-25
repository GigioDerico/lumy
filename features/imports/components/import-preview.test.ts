import assert from "node:assert/strict";

import { buildImportPreviewGroups, buildImportPreviewTabs, buildVisibleImportPreviewRows } from "./import-preview";
import type { ImportSessionRow } from "../types";

function row(id: string, status: ImportSessionRow["status"]): ImportSessionRow {
  return {
    id,
    entity_type: "customers",
    sheet_name: "Clientes",
    row_number: Number(id),
    status,
    payload: { nome: `Cliente ${id}` },
    normalized_payload: {
      name: `Cliente ${id}`,
      email: null,
      phone: null,
      birth_day: null,
      birth_month: null,
      birth_year: null,
      notes: null,
    },
    messages:
      status === "error"
        ? [
            {
              severity: "error",
              entityType: "customers",
              sheetName: "Clientes",
              rowNumber: Number(id),
              field: "email",
              reason: "E-mail invalido",
            },
          ]
        : status === "warning"
          ? [
              {
                severity: "warning",
                entityType: "customers",
                sheetName: "Clientes",
                rowNumber: Number(id),
                field: "telefone",
                reason: "Telefone ausente",
              },
            ]
          : [],
  };
}

const groupedWithErrors = buildImportPreviewGroups([row("1", "valid"), row("2", "error"), row("3", "warning")]);

assert.equal(groupedWithErrors.totalCount, 3);
assert.equal(groupedWithErrors.validRows.length, 1);
assert.equal(groupedWithErrors.invalidRows.length, 1);
assert.equal(groupedWithErrors.warningRows.length, 1);
assert.equal(groupedWithErrors.defaultTab, "invalid");

const groupedWithoutErrors = buildImportPreviewGroups([row("4", "valid"), row("5", "warning")]);

assert.equal(groupedWithoutErrors.defaultTab, "valid");

assert.deepEqual(
  buildImportPreviewTabs(groupedWithErrors).map((tab) => tab.id),
  ["invalid", "valid", "warning"],
);
assert.deepEqual(
  buildImportPreviewTabs(groupedWithoutErrors).map((tab) => tab.id),
  ["valid", "warning"],
);

const groupedWithoutWarnings = buildImportPreviewGroups([row("6", "valid"), row("7", "error")]);

assert.deepEqual(
  buildImportPreviewTabs(groupedWithoutWarnings).map((tab) => tab.id),
  ["invalid", "valid"],
);

const groupedWarningsOnly = buildImportPreviewGroups([row("8", "warning")]);

assert.equal(groupedWarningsOnly.defaultTab, "warning");
assert.deepEqual(
  buildImportPreviewTabs(groupedWarningsOnly).map((tab) => tab.id),
  ["warning"],
);

const groupedEmpty = buildImportPreviewGroups([]);

assert.equal(groupedEmpty.defaultTab, "valid");
assert.deepEqual(
  buildImportPreviewTabs(groupedEmpty).map((tab) => tab.id),
  ["valid"],
);

const manyRows = Array.from({ length: 81 }, (_, index) => row(String(index + 9), "valid"));
const visibleRows = buildVisibleImportPreviewRows(manyRows);

assert.equal(visibleRows.rows.length, 80);
assert.equal(visibleRows.totalCount, 81);
assert.equal(visibleRows.isTruncated, true);

const fewRows = buildVisibleImportPreviewRows(manyRows.slice(0, 2));

assert.equal(fewRows.rows.length, 2);
assert.equal(fewRows.totalCount, 2);
assert.equal(fewRows.isTruncated, false);
