const FORBIDDEN_TENANT_COLUMNS = new Set([
  "salon_id",
  "salao",
  "salão",
  "unidade",
  "tenant",
  "tenant_id",
]);

export function normalizeText(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  const text = String(value).trim();
  return text.length > 0 ? text : null;
}

export function normalizeEmail(value: unknown): string | null {
  const text = normalizeText(value);
  return text ? text.toLowerCase() : null;
}

export function normalizePhone(value: unknown): string | null {
  const text = normalizeText(value);
  if (!text) return null;
  const digits = text.replace(/\D/g, "");
  return digits.length > 0 ? digits : null;
}

export function normalizeMoney(value: unknown): number | null {
  const text = normalizeText(value);
  if (!text) return null;
  const cleaned = text.replace(/R\$/gi, "").replace(/\s/g, "");
  const normalized = cleaned.includes(",")
    ? cleaned.replace(/\./g, "").replace(",", ".")
    : cleaned;
  const numberValue = Number(normalized);
  return Number.isFinite(numberValue) ? numberValue : null;
}

export function normalizePercent(value: unknown): number | null {
  const text = normalizeText(value);
  if (!text) return null;
  const normalized = text.replace("%", "").replace(",", ".").trim();
  const numberValue = Number(normalized);
  return Number.isFinite(numberValue) ? numberValue : null;
}

export function normalizeBoolean(value: unknown, fallback: boolean): boolean {
  const text = normalizeText(value);
  if (!text) return fallback;
  const key = text.toLowerCase();
  if (["true", "1", "sim", "s", "ativo", "ativa", "yes"].includes(key)) return true;
  if (["false", "0", "nao", "não", "n", "inativo", "inativa", "no"].includes(key)) return false;
  return fallback;
}

export function normalizeNameKey(value: unknown): string {
  return String(value ?? "")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ");
}

export function splitServiceNames(value: unknown): string[] {
  const text = normalizeText(value);
  if (!text) return [];
  return text
    .split(";")
    .map((item) => item.trim())
    .filter(Boolean);
}

export function isForbiddenTenantColumn(columnName: string): boolean {
  return FORBIDDEN_TENANT_COLUMNS.has(normalizeNameKey(columnName));
}
