import { z } from "zod";

import { parseBirthdayInput } from "@/features/customers/birthday";
import type { ImportEntityType, ImportMessage, NormalizedImportPayload } from "../types";
import {
  isForbiddenTenantColumn,
  normalizeBoolean,
  normalizeEmail,
  normalizeMoney,
  normalizePercent,
  normalizePhone,
  normalizeText,
  splitServiceNames,
} from "./normalizers";

type NormalizeResult =
  | { success: true; data: NormalizedImportPayload; messages: ImportMessage[] }
  | { success: false; messages: ImportMessage[] };

const emailSchema = z.string().email();

function message(
  entityType: ImportEntityType,
  sheetName: string,
  rowNumber: number,
  field: string,
  reason: string
): ImportMessage {
  return { severity: "error", entityType, sheetName, rowNumber, field, reason };
}

function checkForbiddenColumns(
  entityType: ImportEntityType,
  sheetName: string,
  rowNumber: number,
  payload: Record<string, unknown>
): ImportMessage[] {
  return Object.keys(payload)
    .filter(isForbiddenTenantColumn)
    .map((field) => message(entityType, sheetName, rowNumber, field, "Coluna de salao ignorada; o salao vem do usuario autenticado"));
}

export function normalizeImportRow(
  entityType: ImportEntityType,
  sheetName: string,
  rowNumber: number,
  payload: Record<string, unknown>
): NormalizeResult {
  const messages = checkForbiddenColumns(entityType, sheetName, rowNumber, payload);

  if (entityType === "customers") {
    const name = normalizeText(payload.nome);
    const email = normalizeEmail(payload.email);
    const phone = normalizePhone(payload.telefone);
    const notes = normalizeText(payload.observacoes);
    const birthday = parseBirthdayInput(normalizeText(payload.aniversario));
    if (!name) messages.push(message(entityType, sheetName, rowNumber, "nome", "Nome obrigatorio"));
    if (email && !emailSchema.safeParse(email).success) {
      messages.push(message(entityType, sheetName, rowNumber, "email", "Email invalido"));
    }
    if (birthday === null) {
      messages.push(message(entityType, sheetName, rowNumber, "aniversario", "Aniversario deve estar em dd/mm/aaaa ou dd/mm"));
    }
    if (messages.some((m) => m.severity === "error")) return { success: false, messages };
    if (birthday === null) return { success: false, messages };
    return {
      success: true,
      data: {
        name: name!,
        email,
        phone,
        birth_day: birthday.birth_day,
        birth_month: birthday.birth_month,
        birth_year: birthday.birth_year,
        notes,
      },
      messages,
    };
  }

  if (entityType === "categories") {
    const name = normalizeText(payload.nome);
    if (!name) messages.push(message(entityType, sheetName, rowNumber, "nome", "Nome obrigatorio"));
    if (messages.some((m) => m.severity === "error")) return { success: false, messages };
    return {
      success: true,
      data: {
        name: name!,
        description: normalizeText(payload.descricao),
        color: normalizeText(payload.cor) ?? "#6366f1",
        icon: normalizeText(payload.icone) ?? "box",
        active: normalizeBoolean(payload.ativo, true),
      },
      messages,
    };
  }

  if (entityType === "services") {
    const name = normalizeText(payload.nome);
    const price = normalizeMoney(payload.preco);
    const duration = Number(normalizeText(payload.duracao_minutos));
    const commission = normalizePercent(payload.comissao_percentual);
    if (!name) messages.push(message(entityType, sheetName, rowNumber, "nome", "Nome obrigatorio"));
    if (price === null || price <= 0) messages.push(message(entityType, sheetName, rowNumber, "preco", "Preco deve ser maior que zero"));
    if (!Number.isInteger(duration) || duration <= 0) messages.push(message(entityType, sheetName, rowNumber, "duracao_minutos", "Duracao deve ser inteiro maior que zero"));
    if (commission === null || commission < 0 || commission > 100) {
      messages.push(message(entityType, sheetName, rowNumber, "comissao_percentual", "Comissao deve estar entre 0 e 100"));
    }
    if (messages.some((m) => m.severity === "error")) return { success: false, messages };
    return {
      success: true,
      data: {
        name: name!,
        description: normalizeText(payload.descricao),
        price: price!,
        duration_minutes: duration,
        commission_rate: commission!,
        category_name: normalizeText(payload.categoria_nome),
        active: normalizeBoolean(payload.ativo, true),
      },
      messages,
    };
  }

  const name = normalizeText(payload.nome);
  const serviceNames = splitServiceNames(payload.servicos_nomes);
  const price = normalizeMoney(payload.preco);
  const discount = normalizePercent(payload.desconto_percentual) ?? 0;
  const durationText = normalizeText(payload.duracao_minutos);
  const duration = durationText ? Number(durationText) : null;
  if (!name) messages.push(message(entityType, sheetName, rowNumber, "nome", "Nome obrigatorio"));
  if (serviceNames.length === 0) messages.push(message(entityType, sheetName, rowNumber, "servicos_nomes", "Informe ao menos um servico"));
  if (price === null || price <= 0) messages.push(message(entityType, sheetName, rowNumber, "preco", "Preco deve ser maior que zero"));
  if (discount < 0 || discount > 100) messages.push(message(entityType, sheetName, rowNumber, "desconto_percentual", "Desconto deve estar entre 0 e 100"));
  if (duration !== null && (!Number.isInteger(duration) || duration < 0)) {
    messages.push(message(entityType, sheetName, rowNumber, "duracao_minutos", "Duracao deve ser inteiro maior ou igual a zero"));
  }
  if (messages.some((m) => m.severity === "error")) return { success: false, messages };
  return {
    success: true,
    data: {
      name: name!,
      description: normalizeText(payload.descricao),
      service_names: serviceNames,
      discount_percent: discount,
      price: price!,
      duration_minutes: duration,
      active: normalizeBoolean(payload.ativo, true),
    },
    messages,
  };
}
