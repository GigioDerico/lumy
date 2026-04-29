import { parse } from "csv-parse/sync";
import ExcelJS from "exceljs";

import type { ImportEntityType, ImportFileType, RawImportRow } from "../types";

const SHEET_TO_ENTITY: Record<string, ImportEntityType> = {
  Clientes: "customers",
  Categorias: "categories",
  Servicos: "services",
  Serviços: "services",
  Pacotes: "packages",
};

const ENTITY_TO_SHEET: Record<ImportEntityType, string> = {
  customers: "Clientes",
  categories: "Categorias",
  services: "Servicos",
  packages: "Pacotes",
};

export type ParseImportInput = {
  buffer: Buffer;
  fileName: string;
  fileType: ImportFileType;
  entityType: ImportEntityType | null;
};

function getCellValue(value: ExcelJS.CellValue): unknown {
  if (value === null || value === undefined) return null;
  if (typeof value === "object" && "text" in value) return value.text;
  if (typeof value === "object" && "result" in value) return null;
  if (value instanceof Date) return value.toISOString();
  return value;
}

export async function parseImportBuffer(input: ParseImportInput): Promise<RawImportRow[]> {
  if (input.fileType === "csv") {
    if (!input.entityType) throw new Error("CSV exige entityType");
    const records = parse(input.buffer, {
      bom: true,
      columns: true,
      skip_empty_lines: true,
      trim: true,
    }) as Record<string, unknown>[];
    return records.map((payload, index) => ({
      entityType: input.entityType!,
      sheetName: ENTITY_TO_SHEET[input.entityType!],
      rowNumber: index + 2,
      payload,
    }));
  }

  const workbook = new ExcelJS.Workbook();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  await workbook.xlsx.load(input.buffer as any);
  const rows: RawImportRow[] = [];

  for (const worksheet of workbook.worksheets) {
    const entityType = SHEET_TO_ENTITY[worksheet.name];
    if (!entityType) continue;
    const headerRow = worksheet.getRow(1);
    const headers: string[] = [];
    headerRow.eachCell((cell, colNumber) => {
      headers[colNumber] = String(getCellValue(cell.value) ?? "").trim();
    });

    worksheet.eachRow((row, rowNumber) => {
      if (rowNumber === 1) return;
      const payload: Record<string, unknown> = {};
      let hasAnyValue = false;
      row.eachCell({ includeEmpty: false }, (cell, colNumber) => {
        const header = headers[colNumber];
        if (!header) return;
        const value = getCellValue(cell.value);
        if (value !== null && value !== undefined && String(value).trim() !== "") hasAnyValue = true;
        payload[header] = value;
      });
      if (hasAnyValue) rows.push({ entityType, sheetName: worksheet.name, rowNumber, payload });
    });
  }

  return rows;
}
