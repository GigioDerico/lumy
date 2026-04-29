import assert from "node:assert/strict";

import { buildPreviewRows } from "./validate-session";

const rows = buildPreviewRows([
  { entityType: "categories", sheetName: "Categorias", rowNumber: 2, payload: { nome: "Cabelo" } },
  { entityType: "services", sheetName: "Servicos", rowNumber: 2, payload: { nome: "Corte", preco: "80", duracao_minutos: "45", comissao_percentual: "30", categoria_nome: "Cabelo" } },
  { entityType: "packages", sheetName: "Pacotes", rowNumber: 2, payload: { nome: "Combo", servicos_nomes: "Corte", preco: "100" } },
]);

assert.equal(rows.previewRows.length, 3);
assert.equal(rows.summary.categories.total, 1);
assert.equal(rows.summary.services.total, 1);
assert.equal(rows.summary.packages.total, 1);
assert.equal(rows.errorCount, 0);
assert.equal(rows.warningCount, 0);
assert.equal(rows.previewRows[0].status, "valid");

const invalid = buildPreviewRows([
  { entityType: "services", sheetName: "Servicos", rowNumber: 2, payload: { nome: "", preco: "abc", duracao_minutos: "0", comissao_percentual: "150" } },
]);

assert.equal(invalid.errorCount, 4);
assert.equal(invalid.previewRows[0].status, "error");
assert.equal(invalid.summary.services.errors, 1);

const relationErrors = buildPreviewRows([
  { entityType: "packages", sheetName: "Pacotes", rowNumber: 2, payload: { nome: "Combo", servicos_nomes: "Servico inexistente", preco: "100" } },
]);
assert.equal(relationErrors.previewRows[0].status, "error");
assert.equal(relationErrors.previewRows[0].messages.some((m) => m.field === "servicos_nomes"), true);

console.log("validate-session ok");
