export type ImportEntityType = "customers" | "categories" | "services" | "packages";
export type ImportFileType = "xlsx" | "csv";
export type ImportDuplicateStrategy = "block" | "ignore" | "update";
export type ImportSessionStatus = "uploaded" | "validated" | "failed_validation" | "confirmed" | "failed_confirm";
export type ImportRowStatus = "valid" | "warning" | "error" | "ignored" | "created" | "updated";
export type ImportMessageSeverity = "error" | "warning";

export type ImportMessage = {
  severity: ImportMessageSeverity;
  entityType: ImportEntityType;
  sheetName: string;
  rowNumber: number;
  field: string;
  reason: string;
};

export type RawImportRow = {
  entityType: ImportEntityType;
  sheetName: string;
  rowNumber: number;
  payload: Record<string, unknown>;
};

export type NormalizedCustomer = {
  name: string;
  email: string | null;
  phone: string | null;
  birth_day: number | null;
  birth_month: number | null;
  birth_year: number | null;
  notes: string | null;
};

export type NormalizedCategory = {
  name: string;
  description: string | null;
  color: string;
  icon: string;
  active: boolean;
};

export type NormalizedService = {
  name: string;
  description: string | null;
  price: number;
  duration_minutes: number;
  commission_plus: number;
  category_name: string | null;
  active: boolean;
};

export type NormalizedPackage = {
  name: string;
  description: string | null;
  service_names: string[];
  discount_percent: number;
  price: number;
  duration_minutes: number | null;
  active: boolean;
};

export type NormalizedImportPayload =
  | NormalizedCustomer
  | NormalizedCategory
  | NormalizedService
  | NormalizedPackage;

export type ImportSummaryByEntity = {
  total: number;
  valid: number;
  warnings: number;
  errors: number;
  ignored: number;
};

export type ImportSessionSummary = Record<ImportEntityType, ImportSummaryByEntity>;

export type ImportSessionRow = {
  id: string;
  entity_type: ImportEntityType;
  sheet_name: string;
  row_number: number;
  status: ImportRowStatus;
  payload: Record<string, unknown>;
  normalized_payload: NormalizedImportPayload | Record<string, never>;
  messages: ImportMessage[];
};

export type ImportSessionDetail = {
  id: string;
  file_name: string;
  file_type: ImportFileType;
  entity_type: ImportEntityType | null;
  duplicate_strategy: ImportDuplicateStrategy;
  status: ImportSessionStatus;
  summary: ImportSessionSummary;
  created_count: number;
  updated_count: number;
  ignored_count: number;
  error_count: number;
  warning_count: number;
  created_at: string;
  confirmed_at: string | null;
  rows: ImportSessionRow[];
};

export type ImportHistoryItem = Omit<ImportSessionDetail, "rows" | "summary"> & {
  summary: ImportSessionSummary | Record<string, never>;
  created_by_name: string | null;
};
