import assert from "node:assert/strict";
import ExcelJS from "exceljs";

import { parseImportBuffer } from "./parse-file";

(async () => {
  const workbook = new ExcelJS.Workbook();
  const customers = workbook.addWorksheet("Clientes");
  customers.addRow(["nome", "email", "telefone", "salon_id"]);
  customers.addRow(["Ana", "ana@example.com", "11999991111", "evil"]);
  const categories = workbook.addWorksheet("Categorias");
  categories.addRow(["nome"]);
  categories.addRow(["Cabelo"]);
  const buffer = Buffer.from(await workbook.xlsx.writeBuffer());

  const excelRows = await parseImportBuffer({
    buffer,
    fileName: "modelo.xlsx",
    fileType: "xlsx",
    entityType: null,
  });

  assert.equal(excelRows.length, 2);
  assert.equal(excelRows[0].entityType, "customers");
  assert.equal(excelRows[0].rowNumber, 2);
  assert.equal(excelRows[0].payload.nome, "Ana");
  assert.equal(excelRows[0].payload.salon_id, "evil");
  assert.equal(excelRows[1].entityType, "categories");

  const csvRows = await parseImportBuffer({
    buffer: Buffer.from("nome,email\nBruna,bruna@example.com\n"),
    fileName: "clientes.csv",
    fileType: "csv",
    entityType: "customers",
  });

  assert.equal(csvRows.length, 1);
  assert.equal(csvRows[0].entityType, "customers");
  assert.equal(csvRows[0].sheetName, "Clientes");
  assert.equal(csvRows[0].payload.nome, "Bruna");

  console.log("parse-file ok");
})();
