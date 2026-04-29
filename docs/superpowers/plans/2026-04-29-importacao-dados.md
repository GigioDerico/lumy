# Importacao de Dados Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Implementar o modulo `Administracao > Importar dados` para validar, pré-visualizar e confirmar imports de clientes, categorias, servicos e pacotes via CSV ou Excel, sempre isolado por `salon_id` do usuario autenticado.

**Architecture:** Fluxo em duas etapas com `import_sessions` e `import_session_rows`: upload cria sessao, parseia e valida no servidor; confirmacao grava dados de forma idempotente no salao do admin autenticado. Parser, normalizadores, validadores e aplicador ficam em `features/imports/server/*`; API routes Next.js fazem auth/admin/salon guard e chamam esses serviços. UI client consome endpoints REST com upload multipart, preview responsivo e historico em cards no mobile.

**Tech Stack:** Next.js 16 App Router, TypeScript strict, React 19, Tailwind CSS, shadcn/ui existente, lucide-react, Zod, Supabase service role client, `exceljs`, `csv-parse`, testes Node com `tsx` e `node:assert/strict`

---

## Contexto Critico

- `AGENTS.md` exige ler docs relevantes de Next.js em `node_modules/next/dist/docs/` antes de escrever codigo.
- Docs ja identificadas para implementacao: `node_modules/next/dist/docs/01-app/01-getting-started/15-route-handlers.md`, `node_modules/next/dist/docs/01-app/03-api-reference/03-file-conventions/page.md`, `node_modules/next/dist/docs/01-app/01-getting-started/05-server-and-client-components.md`.
- `lumy-design-system/project/RESPONSIVIDADE.md` deve ser aplicado antes da UI e validado no fim.
- Usar `createServerClient()` para sessao e `createServiceRoleClient()` para queries protegidas no servidor.
- Apenas `profile.role === "admin"` pode acessar importacao.
- O arquivo enviado nunca define salao. Ignorar colunas como `salon_id`, `salao`, `salão`, `unidade`.
- Valores monetarios de `services.price`, `packages.price` e `packages.original_price` ficam em centavos no banco.
- `services.id` e `packages.id` sao UUID internos; `services.public_id` e `packages.public_id` sao IDs exibidos.
- `categories.id` e inteiro.
- `package_services.service_id` usa UUID de `services.id`.
- `packages.original_price` deve ser calculado pela soma dos servicos quando possivel; se nao houver servicos novos ainda resolvidos, usar `price` como fallback apenas para pacote sem desconto.
- Produtos ficam fora da V1.

## File Map

### Dependencias e Config

- Modify: `package.json` para adicionar `exceljs`, `csv-parse`, `tsx` e scripts de teste de importacao.
- Modify: `package-lock.json` via `npm install`.
- Keep: `pnpm-lock.yaml` nao editar manualmente; se o executor usa pnpm, rodar `pnpm install` depois e commitar lock atualizado.

### Supabase

- Create: `supabase/migrations/072_create_import_sessions.sql`.

### Server Feature

- Create: `features/imports/types.ts` para tipos compartilhados.
- Create: `features/imports/server/auth.ts` para auth/admin/salon guard.
- Create: `features/imports/server/normalizers.ts` para moeda, percentual, booleano, telefone, texto e nome-chave.
- Create: `features/imports/server/schemas.ts` para schemas Zod por entidade.
- Create: `features/imports/server/parse-file.ts` para Excel/CSV -> linhas brutas.
- Create: `features/imports/server/template.ts` para gerar workbook Excel.
- Create: `features/imports/server/validate-session.ts` para resolver duplicados/relacionamentos e persistir preview.
- Create: `features/imports/server/confirm-session.ts` para aplicar import idempotente.
- Create: `features/imports/server/index.ts` para exports do servidor.

### API Routes

- Create: `app/api/imports/template/route.ts`.
- Create: `app/api/imports/sessions/route.ts`.
- Create: `app/api/imports/sessions/[id]/route.ts`.
- Create: `app/api/imports/sessions/[id]/confirm/route.ts`.
- Create: `app/api/imports/history/route.ts`.

### UI Feature

- Create: `features/imports/hooks/use-import-history.ts`.
- Create: `features/imports/hooks/use-import-session.ts`.
- Create: `features/imports/components/import-upload-card.tsx`.
- Create: `features/imports/components/import-steps-card.tsx`.
- Create: `features/imports/components/import-preview.tsx`.
- Create: `features/imports/components/import-history.tsx`.
- Create: `features/imports/components/import-data-page.tsx`.
- Create: `features/imports/index.ts`.
- Create: `app/(dashboard)/importar-dados/page.tsx`.
- Modify: `components/lumy/dashboard-shell.tsx` para item `Importar dados` dentro de `Administração` apenas para admin.

### Tests

- Create: `features/imports/server/normalizers.test.ts`.
- Create: `features/imports/server/schemas.test.ts`.
- Create: `features/imports/server/parse-file.test.ts`.
- Create: `features/imports/server/validate-session.test.ts`.
- Create: `features/imports/server/confirm-session.test.ts`.

---

## Task 1: Dependencias e Scripts de Teste

**Files:**
- Modify: `package.json`
- Modify: `package-lock.json`

- [ ] **Step 1: Instalar dependencias de runtime**

Run:

```bash
npm install exceljs csv-parse
```

Expected: `package.json` passa a conter `exceljs` e `csv-parse` em `dependencies`; `package-lock.json` atualizado.

- [ ] **Step 2: Instalar runner TypeScript para testes de importacao**

Run:

```bash
npm install -D tsx
```

Expected: `package.json` passa a conter `tsx` em `devDependencies`; `package-lock.json` atualizado.

- [ ] **Step 3: Adicionar scripts de teste focados**

Modify `package.json` scripts to include:

```json
{
  "scripts": {
    "dev": "next dev",
    "build": "next build",
    "start": "next start",
    "lint": "eslint",
    "test": "specify",
    "test:imports": "tsx features/imports/server/normalizers.test.ts && tsx features/imports/server/schemas.test.ts && tsx features/imports/server/parse-file.test.ts && tsx features/imports/server/validate-session.test.ts && tsx features/imports/server/confirm-session.test.ts"
  }
}
```

Expected: JSON valido, scripts existentes preservados.

- [ ] **Step 4: Rodar script antes dos testes existirem para confirmar falha esperada**

Run:

```bash
npm run test:imports
```

Expected: FAIL com erro semelhante a `Cannot find module` para `features/imports/server/normalizers.test.ts`.

- [ ] **Step 5: Commit**

Run:

```bash
git add package.json package-lock.json
git commit -m "chore: add import tooling"
```

Expected: commit criado apenas com dependencias/scripts.

---

## Task 2: Migration das Sessoes de Importacao

**Files:**
- Create: `supabase/migrations/072_create_import_sessions.sql`

- [ ] **Step 1: Criar migration com tabelas, constraints, RLS e indices**

Create `supabase/migrations/072_create_import_sessions.sql`:

```sql
-- supabase/migrations/072_create_import_sessions.sql

CREATE TABLE IF NOT EXISTS public.import_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  salon_id uuid NOT NULL REFERENCES public.salons(id) ON DELETE CASCADE,
  created_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  file_name text NOT NULL,
  file_type text NOT NULL CHECK (file_type IN ('xlsx', 'csv')),
  entity_type text CHECK (entity_type IN ('customers', 'categories', 'services', 'packages')),
  duplicate_strategy text NOT NULL DEFAULT 'block' CHECK (duplicate_strategy IN ('block', 'ignore', 'update')),
  status text NOT NULL DEFAULT 'uploaded' CHECK (status IN ('uploaded', 'validated', 'failed_validation', 'confirmed', 'failed_confirm')),
  summary jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_count integer NOT NULL DEFAULT 0,
  updated_count integer NOT NULL DEFAULT 0,
  ignored_count integer NOT NULL DEFAULT 0,
  error_count integer NOT NULL DEFAULT 0,
  warning_count integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  confirmed_at timestamptz
);

CREATE INDEX IF NOT EXISTS import_sessions_salon_created_idx
  ON public.import_sessions (salon_id, created_at DESC);

CREATE INDEX IF NOT EXISTS import_sessions_created_by_idx
  ON public.import_sessions (created_by, created_at DESC);

CREATE TABLE IF NOT EXISTS public.import_session_rows (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id uuid NOT NULL REFERENCES public.import_sessions(id) ON DELETE CASCADE,
  entity_type text NOT NULL CHECK (entity_type IN ('customers', 'categories', 'services', 'packages')),
  sheet_name text NOT NULL,
  row_number integer NOT NULL,
  status text NOT NULL CHECK (status IN ('valid', 'warning', 'error', 'ignored', 'created', 'updated')),
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  normalized_payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  messages jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS import_session_rows_session_idx
  ON public.import_session_rows (session_id, entity_type, row_number);

CREATE INDEX IF NOT EXISTS import_session_rows_status_idx
  ON public.import_session_rows (session_id, status);

ALTER TABLE public.import_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.import_session_rows ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "import_sessions_select_by_salon_admin" ON public.import_sessions;
CREATE POLICY "import_sessions_select_by_salon_admin"
  ON public.import_sessions FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.user_id = auth.uid()
      AND p.salon_id = import_sessions.salon_id
      AND p.role = 'admin'
      AND p.is_active = true
  ));

DROP POLICY IF EXISTS "import_sessions_insert_by_salon_admin" ON public.import_sessions;
CREATE POLICY "import_sessions_insert_by_salon_admin"
  ON public.import_sessions FOR INSERT TO authenticated
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.user_id = auth.uid()
      AND p.salon_id = import_sessions.salon_id
      AND p.role = 'admin'
      AND p.is_active = true
  ));

DROP POLICY IF EXISTS "import_sessions_update_by_salon_admin" ON public.import_sessions;
CREATE POLICY "import_sessions_update_by_salon_admin"
  ON public.import_sessions FOR UPDATE TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.user_id = auth.uid()
      AND p.salon_id = import_sessions.salon_id
      AND p.role = 'admin'
      AND p.is_active = true
  ))
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.user_id = auth.uid()
      AND p.salon_id = import_sessions.salon_id
      AND p.role = 'admin'
      AND p.is_active = true
  ));

DROP POLICY IF EXISTS "import_session_rows_select_by_session_salon_admin" ON public.import_session_rows;
CREATE POLICY "import_session_rows_select_by_session_salon_admin"
  ON public.import_session_rows FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1
    FROM public.import_sessions s
    JOIN public.profiles p ON p.salon_id = s.salon_id
    WHERE s.id = import_session_rows.session_id
      AND p.user_id = auth.uid()
      AND p.role = 'admin'
      AND p.is_active = true
  ));

DROP POLICY IF EXISTS "import_session_rows_insert_by_session_salon_admin" ON public.import_session_rows;
CREATE POLICY "import_session_rows_insert_by_session_salon_admin"
  ON public.import_session_rows FOR INSERT TO authenticated
  WITH CHECK (EXISTS (
    SELECT 1
    FROM public.import_sessions s
    JOIN public.profiles p ON p.salon_id = s.salon_id
    WHERE s.id = import_session_rows.session_id
      AND p.user_id = auth.uid()
      AND p.role = 'admin'
      AND p.is_active = true
  ));

DROP POLICY IF EXISTS "import_session_rows_update_by_session_salon_admin" ON public.import_session_rows;
CREATE POLICY "import_session_rows_update_by_session_salon_admin"
  ON public.import_session_rows FOR UPDATE TO authenticated
  USING (EXISTS (
    SELECT 1
    FROM public.import_sessions s
    JOIN public.profiles p ON p.salon_id = s.salon_id
    WHERE s.id = import_session_rows.session_id
      AND p.user_id = auth.uid()
      AND p.role = 'admin'
      AND p.is_active = true
  ))
  WITH CHECK (EXISTS (
    SELECT 1
    FROM public.import_sessions s
    JOIN public.profiles p ON p.salon_id = s.salon_id
    WHERE s.id = import_session_rows.session_id
      AND p.user_id = auth.uid()
      AND p.role = 'admin'
      AND p.is_active = true
  ));
```

- [ ] **Step 2: Validar migration localmente**

Run:

```bash
supabase migration list --local
```

Expected: comando lista migrations locais e inclui `072_create_import_sessions.sql` como arquivo novo ainda nao aplicado no banco remoto.

- [ ] **Step 3: Commit**

Run:

```bash
git add supabase/migrations/072_create_import_sessions.sql
git commit -m "feat: add import session schema"
```

Expected: commit criado com migration.

---

## Task 3: Tipos Compartilhados de Importacao

**Files:**
- Create: `features/imports/types.ts`

- [ ] **Step 1: Criar tipos canonicos**

Create `features/imports/types.ts`:

```ts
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
  commission_rate: number;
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
```

- [ ] **Step 2: Rodar typecheck via build**

Run:

```bash
npm run build
```

Expected: build falha somente se houver erro TypeScript existente ou novo; se falhar por arquivo novo, corrigir imports/tipos antes de continuar.

- [ ] **Step 3: Commit**

Run:

```bash
git add features/imports/types.ts
git commit -m "feat: add import types"
```

Expected: commit criado.

---

## Task 4: Normalizadores + Testes

**Files:**
- Create: `features/imports/server/normalizers.ts`
- Create: `features/imports/server/normalizers.test.ts`

- [ ] **Step 1: Escrever teste falhando dos normalizadores**

Create `features/imports/server/normalizers.test.ts`:

```ts
import assert from "node:assert/strict";

import {
  isForbiddenTenantColumn,
  normalizeBoolean,
  normalizeEmail,
  normalizeMoney,
  normalizeNameKey,
  normalizePercent,
  normalizePhone,
  normalizeText,
  splitServiceNames,
} from "./normalizers";

assert.equal(normalizeText("  Maria  "), "Maria");
assert.equal(normalizeText(""), null);
assert.equal(normalizeText(null), null);
assert.equal(normalizeEmail(" TESTE@EMAIL.COM "), "teste@email.com");
assert.equal(normalizePhone("(11) 98888-7777"), "11988887777");
assert.equal(normalizeMoney("R$ 1.234,56"), 1234.56);
assert.equal(normalizeMoney("49.90"), 49.9);
assert.equal(normalizePercent("12,5%"), 12.5);
assert.equal(normalizeBoolean("sim", false), true);
assert.equal(normalizeBoolean("não", true), false);
assert.equal(normalizeBoolean("", true), true);
assert.equal(normalizeNameKey("  Corte Feminino  "), "corte feminino");
assert.deepEqual(splitServiceNames("Corte; Escova ;Hidratação"), ["Corte", "Escova", "Hidratação"]);
assert.equal(isForbiddenTenantColumn("salon_id"), true);
assert.equal(isForbiddenTenantColumn("salao"), true);
assert.equal(isForbiddenTenantColumn("unidade"), true);
assert.equal(isForbiddenTenantColumn("nome"), false);

console.log("normalizers ok");
```

- [ ] **Step 2: Rodar teste e confirmar falha**

Run:

```bash
npx tsx features/imports/server/normalizers.test.ts
```

Expected: FAIL com `Cannot find module './normalizers'`.

- [ ] **Step 3: Implementar normalizadores**

Create `features/imports/server/normalizers.ts`:

```ts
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
```

- [ ] **Step 4: Rodar teste e confirmar passe**

Run:

```bash
npx tsx features/imports/server/normalizers.test.ts
```

Expected: PASS e imprime `normalizers ok`.

- [ ] **Step 5: Commit**

Run:

```bash
git add features/imports/server/normalizers.ts features/imports/server/normalizers.test.ts
git commit -m "feat: add import normalizers"
```

Expected: commit criado.

---

## Task 5: Schemas de Validacao + Testes

**Files:**
- Create: `features/imports/server/schemas.ts`
- Create: `features/imports/server/schemas.test.ts`

- [ ] **Step 1: Escrever teste falhando dos schemas**

Create `features/imports/server/schemas.test.ts`:

```ts
import assert from "node:assert/strict";

import { normalizeImportRow } from "./schemas";

const customer = normalizeImportRow("customers", "Clientes", 2, {
  nome: "Ana",
  email: "ANA@EXEMPLO.COM",
  telefone: "(11) 99999-1111",
  observacoes: "VIP",
});
assert.equal(customer.success, true);
if (customer.success) {
  assert.equal(customer.data.name, "Ana");
  assert.equal(customer.data.email, "ana@exemplo.com");
  assert.equal(customer.data.phone, "11999991111");
}

const category = normalizeImportRow("categories", "Categorias", 2, { nome: "Cabelo" });
assert.equal(category.success, true);
if (category.success) {
  assert.equal(category.data.color, "#6366f1");
  assert.equal(category.data.icon, "box");
  assert.equal(category.data.active, true);
}

const service = normalizeImportRow("services", "Servicos", 2, {
  nome: "Corte",
  preco: "R$ 80,00",
  duracao_minutos: "45",
  comissao_percentual: "30%",
  categoria_nome: "Cabelo",
});
assert.equal(service.success, true);
if (service.success) {
  assert.equal(service.data.price, 80);
  assert.equal(service.data.duration_minutes, 45);
  assert.equal(service.data.commission_rate, 30);
  assert.equal(service.data.category_name, "Cabelo");
}

const pack = normalizeImportRow("packages", "Pacotes", 2, {
  nome: "Dia da noiva",
  servicos_nomes: "Corte; Escova",
  preco: "300",
});
assert.equal(pack.success, true);
if (pack.success) {
  assert.deepEqual(pack.data.service_names, ["Corte", "Escova"]);
  assert.equal(pack.data.price, 300);
}

const invalid = normalizeImportRow("services", "Servicos", 3, {
  nome: "",
  preco: "abc",
  duracao_minutos: "0",
  comissao_percentual: "120",
});
assert.equal(invalid.success, false);
if (!invalid.success) {
  assert.equal(invalid.messages.some((m) => m.field === "nome"), true);
  assert.equal(invalid.messages.some((m) => m.field === "preco"), true);
  assert.equal(invalid.messages.some((m) => m.field === "duracao_minutos"), true);
  assert.equal(invalid.messages.some((m) => m.field === "comissao_percentual"), true);
}

console.log("schemas ok");
```

- [ ] **Step 2: Rodar teste e confirmar falha**

Run:

```bash
npx tsx features/imports/server/schemas.test.ts
```

Expected: FAIL com `Cannot find module './schemas'`.

- [ ] **Step 3: Implementar schemas e normalizacao por entidade**

Create `features/imports/server/schemas.ts`:

```ts
import { z } from "zod";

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
    if (!name) messages.push(message(entityType, sheetName, rowNumber, "nome", "Nome obrigatorio"));
    if (email && !emailSchema.safeParse(email).success) {
      messages.push(message(entityType, sheetName, rowNumber, "email", "Email invalido"));
    }
    if (messages.some((m) => m.severity === "error")) return { success: false, messages };
    return { success: true, data: { name: name!, email, phone, notes }, messages };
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
```

- [ ] **Step 4: Rodar teste e confirmar passe**

Run:

```bash
npx tsx features/imports/server/schemas.test.ts
```

Expected: PASS e imprime `schemas ok`.

- [ ] **Step 5: Commit**

Run:

```bash
git add features/imports/server/schemas.ts features/imports/server/schemas.test.ts
git commit -m "feat: add import validation schemas"
```

Expected: commit criado.

---

## Task 6: Parser Excel/CSV + Testes

**Files:**
- Create: `features/imports/server/parse-file.ts`
- Create: `features/imports/server/parse-file.test.ts`

- [ ] **Step 1: Escrever teste falhando do parser**

Create `features/imports/server/parse-file.test.ts`:

```ts
import assert from "node:assert/strict";
import ExcelJS from "exceljs";

import { parseImportBuffer } from "./parse-file";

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
```

- [ ] **Step 2: Rodar teste e confirmar falha**

Run:

```bash
npx tsx features/imports/server/parse-file.test.ts
```

Expected: FAIL com `Cannot find module './parse-file'`.

- [ ] **Step 3: Implementar parser**

Create `features/imports/server/parse-file.ts`:

```ts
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
  await workbook.xlsx.load(input.buffer);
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
```

- [ ] **Step 4: Rodar teste e confirmar passe**

Run:

```bash
npx tsx features/imports/server/parse-file.test.ts
```

Expected: PASS e imprime `parse-file ok`.

- [ ] **Step 5: Commit**

Run:

```bash
git add features/imports/server/parse-file.ts features/imports/server/parse-file.test.ts
git commit -m "feat: parse import files"
```

Expected: commit criado.

---

## Task 7: Template Excel

**Files:**
- Create: `features/imports/server/template.ts`

- [ ] **Step 1: Criar gerador do workbook modelo**

Create `features/imports/server/template.ts`:

```ts
import ExcelJS from "exceljs";

const sheets = [
  {
    name: "Clientes",
    columns: ["nome", "email", "telefone", "observacoes"],
    example: ["Ana Silva", "ana@email.com", "11999991111", "Cliente VIP"],
  },
  {
    name: "Categorias",
    columns: ["nome", "descricao", "cor", "icone", "ativo"],
    example: ["Cabelo", "Servicos de cabelo", "#6F2D5C", "scissors", "sim"],
  },
  {
    name: "Servicos",
    columns: ["nome", "descricao", "preco", "duracao_minutos", "comissao_percentual", "categoria_nome", "ativo"],
    example: ["Corte feminino", "Corte e finalizacao", "120,00", "60", "30", "Cabelo", "sim"],
  },
  {
    name: "Pacotes",
    columns: ["nome", "descricao", "servicos_nomes", "desconto_percentual", "preco", "duracao_minutos", "ativo"],
    example: ["Dia da noiva", "Preparacao completa", "Corte feminino; Escova", "10", "300,00", "180", "sim"],
  },
];

export async function buildImportTemplateBuffer(): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "Lumy";
  workbook.created = new Date();

  const instructions = workbook.addWorksheet("Instrucoes");
  instructions.addRows([
    ["Modelo de importacao Lumy"],
    ["Preencha as abas Clientes, Categorias, Servicos e Pacotes."],
    ["Nao inclua salon_id, salao ou unidade. O Lumy usa o salao do usuario autenticado."],
    ["Pacotes usam nomes de servicos separados por ponto e virgula (;)."],
    ["Servicos podem referenciar categoria pelo campo categoria_nome."],
  ]);
  instructions.getColumn(1).width = 110;

  for (const sheet of sheets) {
    const worksheet = workbook.addWorksheet(sheet.name);
    worksheet.addRow(sheet.columns);
    worksheet.addRow(sheet.example);
    worksheet.getRow(1).font = { bold: true, color: { argb: "FFFFFFFF" } };
    worksheet.getRow(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF6F2D5C" } };
    sheet.columns.forEach((_, index) => {
      worksheet.getColumn(index + 1).width = 24;
    });
  }

  return Buffer.from(await workbook.xlsx.writeBuffer());
}
```

- [ ] **Step 2: Criar export server barrel**

Create `features/imports/server/index.ts`:

```ts
export * from "./template";
export * from "./parse-file";
export * from "./schemas";
```

- [ ] **Step 3: Verificar TypeScript**

Run:

```bash
npm run build
```

Expected: build passa ou falha por problema existente não relacionado; se falhar por `features/imports/server/template.ts`, corrigir.

- [ ] **Step 4: Commit**

Run:

```bash
git add features/imports/server/template.ts features/imports/server/index.ts
git commit -m "feat: add import template generator"
```

Expected: commit criado.

---

## Task 8: Auth Guard Server para Imports

**Files:**
- Create: `features/imports/server/auth.ts`

- [ ] **Step 1: Implementar guard admin/salon**

Create `features/imports/server/auth.ts`:

```ts
import { NextResponse } from "next/server";

import { createServerClient, createServiceRoleClient } from "@/lib/supabase/server";

export type ImportAuthProfile = {
  userId: string;
  salonId: string;
  role: string;
};

export type ImportAuthResult =
  | { ok: true; profile: ImportAuthProfile }
  | { ok: false; response: NextResponse };

export async function requireImportAdmin(): Promise<ImportAuthResult> {
  const supabase = await createServerClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    return { ok: false, response: NextResponse.json({ error: "unauthorized" }, { status: 401 }) };
  }

  const adminClient = createServiceRoleClient();
  const { data: profile, error: profileError } = await adminClient
    .from("profiles")
    .select("role, salon_id, is_active")
    .eq("user_id", user.id)
    .maybeSingle<{ role: string; salon_id: string; is_active: boolean }>();

  if (profileError || !profile || !profile.is_active) {
    return { ok: false, response: NextResponse.json({ error: "unauthorized" }, { status: 401 }) };
  }

  if (profile.role !== "admin") {
    return { ok: false, response: NextResponse.json({ error: "forbidden" }, { status: 403 }) };
  }

  return { ok: true, profile: { userId: user.id, salonId: profile.salon_id, role: profile.role } };
}
```

- [ ] **Step 2: Verificar TypeScript**

Run:

```bash
npm run build
```

Expected: build sem erro novo em `features/imports/server/auth.ts`.

- [ ] **Step 3: Commit**

Run:

```bash
git add features/imports/server/auth.ts
git commit -m "feat: add import admin guard"
```

Expected: commit criado.

---

## Task 9: Validacao de Sessao + Teste Unitario

**Files:**
- Create: `features/imports/server/validate-session.ts`
- Create: `features/imports/server/validate-session.test.ts`

- [ ] **Step 1: Escrever teste unitario da montagem de preview**

Create `features/imports/server/validate-session.test.ts`:

```ts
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

console.log("validate-session ok");
```

- [ ] **Step 2: Rodar teste e confirmar falha**

Run:

```bash
npx tsx features/imports/server/validate-session.test.ts
```

Expected: FAIL com `Cannot find module './validate-session'`.

- [ ] **Step 3: Implementar preview basico e persistencia de sessao**

Create `features/imports/server/validate-session.ts`:

```ts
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
```

- [ ] **Step 4: Rodar teste e confirmar passe**

Run:

```bash
npx tsx features/imports/server/validate-session.test.ts
```

Expected: PASS e imprime `validate-session ok`.

- [ ] **Step 5: Commit**

Run:

```bash
git add features/imports/server/validate-session.ts features/imports/server/validate-session.test.ts
git commit -m "feat: validate import sessions"
```

Expected: commit criado.

---

## Task 10: Confirmacao de Sessao + Teste de Idempotencia Pura

**Files:**
- Create: `features/imports/server/confirm-session.ts`
- Create: `features/imports/server/confirm-session.test.ts`
- Modify: `features/imports/server/index.ts`

- [ ] **Step 1: Escrever teste de regras puras de confirmacao**

Create `features/imports/server/confirm-session.test.ts`:

```ts
import assert from "node:assert/strict";

import { canConfirmSession, toCents } from "./confirm-session";

assert.equal(canConfirmSession({ status: "validated", error_count: 0 }), true);
assert.equal(canConfirmSession({ status: "failed_validation", error_count: 1 }), false);
assert.equal(canConfirmSession({ status: "confirmed", error_count: 0 }), false);
assert.equal(toCents(49.9), 4990);
assert.equal(toCents(120), 12000);

console.log("confirm-session ok");
```

- [ ] **Step 2: Rodar teste e confirmar falha**

Run:

```bash
npx tsx features/imports/server/confirm-session.test.ts
```

Expected: FAIL com `Cannot find module './confirm-session'`.

- [ ] **Step 3: Implementar confirmacao idempotente**

Create `features/imports/server/confirm-session.ts`:

```ts
import type { SupabaseClient } from "@supabase/supabase-js";

import type {
  ImportDuplicateStrategy,
  ImportEntityType,
  ImportSessionRow,
  NormalizedCategory,
  NormalizedCustomer,
  NormalizedPackage,
  NormalizedService,
} from "../types";
import { normalizeNameKey } from "./normalizers";

export function toCents(value: number): number {
  return Math.round(value * 100);
}

export function canConfirmSession(session: { status: string; error_count: number }): boolean {
  return session.status === "validated" && session.error_count === 0;
}

type ExistingMaps = {
  customersByEmail: Map<string, { id: string }>;
  customersByPhone: Map<string, { id: string }>;
  categoriesByName: Map<string, { id: number; name: string }>;
  servicesByName: Map<string, { id: string; name: string; price: number; duration_minutes: number }>;
  packagesByName: Map<string, { id: string; name: string }>;
};

async function loadExistingMaps(adminClient: SupabaseClient, salonId: string): Promise<ExistingMaps> {
  const [customers, categories, services, packagesResult] = await Promise.all([
    adminClient.from("customers").select("id, email, phone").eq("salon_id", salonId).is("deleted_at", null),
    adminClient.from("categories").select("id, name").eq("salon_id", salonId).is("deleted_at", null),
    adminClient.from("services").select("id, name, price, duration_minutes").eq("salon_id", salonId).is("deleted_at", null),
    adminClient.from("packages").select("id, name").eq("salon_id", salonId).is("deleted_at", null),
  ]);

  if (customers.error) throw customers.error;
  if (categories.error) throw categories.error;
  if (services.error) throw services.error;
  if (packagesResult.error) throw packagesResult.error;

  return {
    customersByEmail: new Map((customers.data ?? []).filter((row) => row.email).map((row) => [String(row.email).toLowerCase(), { id: row.id }])),
    customersByPhone: new Map((customers.data ?? []).filter((row) => row.phone).map((row) => [String(row.phone), { id: row.id }])),
    categoriesByName: new Map((categories.data ?? []).map((row) => [normalizeNameKey(row.name), { id: row.id, name: row.name }])),
    servicesByName: new Map((services.data ?? []).map((row) => [normalizeNameKey(row.name), { id: row.id, name: row.name, price: row.price, duration_minutes: row.duration_minutes }])),
    packagesByName: new Map((packagesResult.data ?? []).map((row) => [normalizeNameKey(row.name), { id: row.id, name: row.name }])),
  };
}

function duplicateAction(strategy: ImportDuplicateStrategy, exists: boolean): "create" | "update" | "ignore" {
  if (!exists) return "create";
  if (strategy === "update") return "update";
  return "ignore";
}

export async function confirmImportSession(input: {
  adminClient: SupabaseClient;
  sessionId: string;
  salonId: string;
}) {
  const { data: session, error: sessionError } = await input.adminClient
    .from("import_sessions")
    .select("id, salon_id, status, duplicate_strategy, error_count")
    .eq("id", input.sessionId)
    .eq("salon_id", input.salonId)
    .maybeSingle<{ id: string; salon_id: string; status: string; duplicate_strategy: ImportDuplicateStrategy; error_count: number }>();

  if (sessionError) throw sessionError;
  if (!session) return { error: "not_found" as const };
  if (session.status === "confirmed") return { error: "already_confirmed" as const };
  if (!canConfirmSession(session)) return { error: "not_confirmable" as const };

  const { data: rows, error: rowsError } = await input.adminClient
    .from("import_session_rows")
    .select("id, entity_type, sheet_name, row_number, status, payload, normalized_payload, messages")
    .eq("session_id", input.sessionId)
    .in("status", ["valid", "warning"])
    .order("row_number", { ascending: true });

  if (rowsError) throw rowsError;

  const maps = await loadExistingMaps(input.adminClient, input.salonId);
  let createdCount = 0;
  let updatedCount = 0;
  let ignoredCount = 0;

  const orderedTypes: ImportEntityType[] = ["customers", "categories", "services", "packages"];

  for (const entityType of orderedTypes) {
    for (const row of ((rows ?? []) as ImportSessionRow[]).filter((item) => item.entity_type === entityType)) {
      if (entityType === "customers") {
        const payload = row.normalized_payload as NormalizedCustomer;
        const existing = payload.email ? maps.customersByEmail.get(payload.email) : payload.phone ? maps.customersByPhone.get(payload.phone) : null;
        const action = duplicateAction(session.duplicate_strategy, Boolean(existing));
        if (action === "ignore") { ignoredCount += 1; continue; }
        if (action === "update" && existing) {
          const { error } = await input.adminClient.from("customers").update({ name: payload.name, phone: payload.phone, preferences: { notes: payload.notes } }).eq("id", existing.id).eq("salon_id", input.salonId);
          if (error) throw error;
          updatedCount += 1;
          continue;
        }
        const { error } = await input.adminClient.from("customers").insert({ salon_id: input.salonId, name: payload.name, email: payload.email, phone: payload.phone, preferences: { notes: payload.notes } });
        if (error) throw error;
        createdCount += 1;
        continue;
      }

      if (entityType === "categories") {
        const payload = row.normalized_payload as NormalizedCategory;
        const key = normalizeNameKey(payload.name);
        const existing = maps.categoriesByName.get(key);
        const action = duplicateAction(session.duplicate_strategy, Boolean(existing));
        if (action === "ignore") { ignoredCount += 1; continue; }
        if (action === "update" && existing) {
          const { error } = await input.adminClient.from("categories").update({ description: payload.description, color: payload.color, icon: payload.icon, active: payload.active }).eq("id", existing.id).eq("salon_id", input.salonId);
          if (error) throw error;
          updatedCount += 1;
          continue;
        }
        const { data, error } = await input.adminClient.from("categories").insert({ salon_id: input.salonId, name: payload.name, description: payload.description, color: payload.color, icon: payload.icon, active: payload.active }).select("id, name").single();
        if (error) throw error;
        maps.categoriesByName.set(key, { id: data.id, name: data.name });
        createdCount += 1;
        continue;
      }

      if (entityType === "services") {
        const payload = row.normalized_payload as NormalizedService;
        const key = normalizeNameKey(payload.name);
        const existing = maps.servicesByName.get(key);
        const category = payload.category_name ? maps.categoriesByName.get(normalizeNameKey(payload.category_name)) : null;
        const action = duplicateAction(session.duplicate_strategy, Boolean(existing));
        if (action === "ignore") { ignoredCount += 1; continue; }
        const servicePayload = { salon_id: input.salonId, name: payload.name, description: payload.description, price: toCents(payload.price), duration_minutes: payload.duration_minutes, commission_rate: payload.commission_rate, category_id: category?.id ?? null, active: payload.active };
        if (action === "update" && existing) {
          const { error } = await input.adminClient.from("services").update(servicePayload).eq("id", existing.id).eq("salon_id", input.salonId);
          if (error) throw error;
          maps.servicesByName.set(key, { ...existing, price: servicePayload.price, duration_minutes: payload.duration_minutes });
          updatedCount += 1;
          continue;
        }
        const { data, error } = await input.adminClient.from("services").insert(servicePayload).select("id, name, price, duration_minutes").single();
        if (error) throw error;
        maps.servicesByName.set(key, { id: data.id, name: data.name, price: data.price, duration_minutes: data.duration_minutes });
        createdCount += 1;
        continue;
      }

      const payload = row.normalized_payload as NormalizedPackage;
      const key = normalizeNameKey(payload.name);
      const existing = maps.packagesByName.get(key);
      const action = duplicateAction(session.duplicate_strategy, Boolean(existing));
      if (action === "ignore") { ignoredCount += 1; continue; }
      const services = payload.service_names.map((name) => maps.servicesByName.get(normalizeNameKey(name))).filter(Boolean) as { id: string; price: number; duration_minutes: number }[];
      const originalPrice = services.reduce((sum, service) => sum + Number(service.price), 0) || toCents(payload.price);
      const duration = payload.duration_minutes ?? services.reduce((sum, service) => sum + Number(service.duration_minutes), 0);
      const packagePayload = { salon_id: input.salonId, name: payload.name, description: payload.description, duration_minutes: duration, discount_percent: Math.round(payload.discount_percent), price: toCents(payload.price), original_price: originalPrice, active: payload.active };
      if (action === "update" && existing) {
        const { error } = await input.adminClient.from("packages").update(packagePayload).eq("id", existing.id).eq("salon_id", input.salonId);
        if (error) throw error;
        await input.adminClient.from("package_services").delete().eq("package_id", existing.id);
        const { error: linkError } = await input.adminClient.from("package_services").insert(services.map((service) => ({ package_id: existing.id, service_id: service.id })));
        if (linkError) throw linkError;
        updatedCount += 1;
        continue;
      }
      const { data, error } = await input.adminClient.from("packages").insert(packagePayload).select("id, name").single();
      if (error) throw error;
      const { error: linkError } = await input.adminClient.from("package_services").insert(services.map((service) => ({ package_id: data.id, service_id: service.id })));
      if (linkError) throw linkError;
      maps.packagesByName.set(key, { id: data.id, name: data.name });
      createdCount += 1;
    }
  }

  const { error: updateError } = await input.adminClient
    .from("import_sessions")
    .update({ status: "confirmed", created_count: createdCount, updated_count: updatedCount, ignored_count: ignoredCount, confirmed_at: new Date().toISOString() })
    .eq("id", input.sessionId)
    .eq("salon_id", input.salonId);

  if (updateError) throw updateError;
  return { createdCount, updatedCount, ignoredCount };
}
```

- [ ] **Step 4: Atualizar barrel server**

Modify `features/imports/server/index.ts`:

```ts
export * from "./template";
export * from "./parse-file";
export * from "./schemas";
export * from "./validate-session";
export * from "./confirm-session";
export * from "./auth";
```

- [ ] **Step 5: Rodar teste e confirmar passe**

Run:

```bash
npx tsx features/imports/server/confirm-session.test.ts
```

Expected: PASS e imprime `confirm-session ok`.

- [ ] **Step 6: Commit**

Run:

```bash
git add features/imports/server/confirm-session.ts features/imports/server/confirm-session.test.ts features/imports/server/index.ts
git commit -m "feat: confirm import sessions"
```

Expected: commit criado.

---

## Task 11: API Routes de Imports

**Files:**
- Create: `app/api/imports/template/route.ts`
- Create: `app/api/imports/sessions/route.ts`
- Create: `app/api/imports/sessions/[id]/route.ts`
- Create: `app/api/imports/sessions/[id]/confirm/route.ts`
- Create: `app/api/imports/history/route.ts`

- [ ] **Step 1: Implementar download do template**

Create `app/api/imports/template/route.ts`:

```ts
import { NextResponse } from "next/server";

import { requireImportAdmin } from "@/features/imports/server/auth";
import { buildImportTemplateBuffer } from "@/features/imports/server/template";

export async function GET() {
  const auth = await requireImportAdmin();
  if (!auth.ok) return auth.response;

  const buffer = await buildImportTemplateBuffer();
  return new NextResponse(buffer, {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": 'attachment; filename="modelo-importacao-lumy.xlsx"',
    },
  });
}
```

- [ ] **Step 2: Implementar criacao de sessao via upload**

Create `app/api/imports/sessions/route.ts`:

```ts
import { NextResponse } from "next/server";

import type { ImportDuplicateStrategy, ImportEntityType, ImportFileType } from "@/features/imports/types";
import { requireImportAdmin } from "@/features/imports/server/auth";
import { parseImportBuffer } from "@/features/imports/server/parse-file";
import { createValidatedImportSession } from "@/features/imports/server/validate-session";
import { createServiceRoleClient } from "@/lib/supabase/server";

const MAX_FILE_SIZE = 5 * 1024 * 1024;
const MAX_ROWS = 2000;
const duplicateStrategies: ImportDuplicateStrategy[] = ["block", "ignore", "update"];
const entityTypes: ImportEntityType[] = ["customers", "categories", "services", "packages"];

export async function POST(request: Request) {
  const auth = await requireImportAdmin();
  if (!auth.ok) return auth.response;

  const formData = await request.formData();
  const file = formData.get("file");
  const duplicateStrategy = String(formData.get("duplicateStrategy") ?? "block") as ImportDuplicateStrategy;
  const entityTypeValue = formData.get("entityType");
  const entityType = entityTypeValue ? String(entityTypeValue) as ImportEntityType : null;

  if (!(file instanceof File)) return NextResponse.json({ error: "file_required" }, { status: 400 });
  if (!duplicateStrategies.includes(duplicateStrategy)) return NextResponse.json({ error: "invalid_duplicate_strategy" }, { status: 400 });
  if (entityType && !entityTypes.includes(entityType)) return NextResponse.json({ error: "invalid_entity_type" }, { status: 400 });
  if (file.size > MAX_FILE_SIZE) return NextResponse.json({ error: "file_too_large" }, { status: 400 });

  const lowerName = file.name.toLowerCase();
  const fileType: ImportFileType = lowerName.endsWith(".csv") ? "csv" : "xlsx";
  if (fileType === "csv" && !entityType) return NextResponse.json({ error: "csv_entity_type_required" }, { status: 400 });
  if (!lowerName.endsWith(".csv") && !lowerName.endsWith(".xlsx")) return NextResponse.json({ error: "unsupported_file_type" }, { status: 400 });

  const buffer = Buffer.from(await file.arrayBuffer());
  const rawRows = await parseImportBuffer({ buffer, fileName: file.name, fileType, entityType });
  if (rawRows.length > MAX_ROWS) return NextResponse.json({ error: "too_many_rows" }, { status: 400 });

  const adminClient = createServiceRoleClient();
  const sessionId = await createValidatedImportSession({
    adminClient,
    salonId: auth.profile.salonId,
    userId: auth.profile.userId,
    fileName: file.name,
    fileType,
    entityType,
    duplicateStrategy,
    rawRows,
  });

  return NextResponse.json({ id: sessionId }, { status: 201 });
}
```

- [ ] **Step 3: Implementar detalhe da sessao**

Create `app/api/imports/sessions/[id]/route.ts`:

```ts
import { NextResponse } from "next/server";

import { requireImportAdmin } from "@/features/imports/server/auth";
import { createServiceRoleClient } from "@/lib/supabase/server";

export async function GET(_request: Request, context: RouteContext<"/api/imports/sessions/[id]">) {
  const auth = await requireImportAdmin();
  if (!auth.ok) return auth.response;
  const { id } = await context.params;
  const adminClient = createServiceRoleClient();

  const { data: session, error } = await adminClient
    .from("import_sessions")
    .select("id, file_name, file_type, entity_type, duplicate_strategy, status, summary, created_count, updated_count, ignored_count, error_count, warning_count, created_at, confirmed_at")
    .eq("id", id)
    .eq("salon_id", auth.profile.salonId)
    .maybeSingle();

  if (error) return NextResponse.json({ error: "internal_error" }, { status: 500 });
  if (!session) return NextResponse.json({ error: "not_found" }, { status: 404 });

  const { data: rows, error: rowsError } = await adminClient
    .from("import_session_rows")
    .select("id, entity_type, sheet_name, row_number, status, payload, normalized_payload, messages")
    .eq("session_id", id)
    .order("entity_type", { ascending: true })
    .order("row_number", { ascending: true });

  if (rowsError) return NextResponse.json({ error: "internal_error" }, { status: 500 });
  return NextResponse.json({ ...session, rows: rows ?? [] });
}
```

- [ ] **Step 4: Implementar confirmacao**

Create `app/api/imports/sessions/[id]/confirm/route.ts`:

```ts
import { NextResponse } from "next/server";

import { requireImportAdmin } from "@/features/imports/server/auth";
import { confirmImportSession } from "@/features/imports/server/confirm-session";
import { createServiceRoleClient } from "@/lib/supabase/server";

export async function POST(_request: Request, context: RouteContext<"/api/imports/sessions/[id]/confirm">) {
  const auth = await requireImportAdmin();
  if (!auth.ok) return auth.response;
  const { id } = await context.params;

  const result = await confirmImportSession({
    adminClient: createServiceRoleClient(),
    sessionId: id,
    salonId: auth.profile.salonId,
  });

  if ("error" in result) {
    const status = result.error === "not_found" ? 404 : 409;
    return NextResponse.json({ error: result.error }, { status });
  }

  return NextResponse.json(result);
}
```

- [ ] **Step 5: Implementar historico**

Create `app/api/imports/history/route.ts`:

```ts
import { NextResponse } from "next/server";

import { requireImportAdmin } from "@/features/imports/server/auth";
import { createServiceRoleClient } from "@/lib/supabase/server";

export async function GET() {
  const auth = await requireImportAdmin();
  if (!auth.ok) return auth.response;
  const adminClient = createServiceRoleClient();

  const { data, error } = await adminClient
    .from("import_sessions")
    .select("id, file_name, file_type, entity_type, duplicate_strategy, status, summary, created_count, updated_count, ignored_count, error_count, warning_count, created_at, confirmed_at")
    .eq("salon_id", auth.profile.salonId)
    .order("created_at", { ascending: false })
    .limit(20);

  if (error) return NextResponse.json({ error: "internal_error" }, { status: 500 });
  return NextResponse.json({ imports: data ?? [] });
}
```

- [ ] **Step 6: Verificar build**

Run:

```bash
npm run build
```

Expected: build sem erros novos nas rotas de imports.

- [ ] **Step 7: Commit**

Run:

```bash
git add app/api/imports features/imports/server
git commit -m "feat: add import api routes"
```

Expected: commit criado.

---

## Task 12: Hooks Client de Importacao

**Files:**
- Create: `features/imports/hooks/use-import-history.ts`
- Create: `features/imports/hooks/use-import-session.ts`
- Create: `features/imports/index.ts`

- [ ] **Step 1: Criar hook de historico**

Create `features/imports/hooks/use-import-history.ts`:

```ts
"use client";

import { useQuery } from "@tanstack/react-query";

import type { ImportHistoryItem } from "../types";

export function useImportHistory() {
  return useQuery({
    queryKey: ["import-history"],
    queryFn: async () => {
      const response = await fetch("/api/imports/history");
      if (!response.ok) throw new Error("Falha ao carregar historico de importacoes");
      return (await response.json()) as { imports: ImportHistoryItem[] };
    },
    staleTime: 30_000,
  });
}
```

- [ ] **Step 2: Criar hook de sessao**

Create `features/imports/hooks/use-import-session.ts`:

```ts
"use client";

import { useQuery } from "@tanstack/react-query";

import type { ImportSessionDetail } from "../types";

export function useImportSession(sessionId: string | null) {
  return useQuery({
    queryKey: ["import-session", sessionId],
    enabled: Boolean(sessionId),
    queryFn: async () => {
      const response = await fetch(`/api/imports/sessions/${sessionId}`);
      if (!response.ok) throw new Error("Falha ao carregar previa da importacao");
      return (await response.json()) as ImportSessionDetail;
    },
    staleTime: 5_000,
  });
}
```

- [ ] **Step 3: Criar barrel publico**

Create `features/imports/index.ts`:

```ts
export * from "./components/import-data-page";
export * from "./types";
```

- [ ] **Step 4: Verificar TypeScript**

Run:

```bash
npm run build
```

Expected: build sem erro novo nos hooks.

- [ ] **Step 5: Commit**

Run:

```bash
git add features/imports/hooks features/imports/index.ts
git commit -m "feat: add import hooks"
```

Expected: commit criado.

---

## Task 13: Componentes UI Responsivos

**Files:**
- Create: `features/imports/components/import-upload-card.tsx`
- Create: `features/imports/components/import-steps-card.tsx`
- Create: `features/imports/components/import-preview.tsx`
- Create: `features/imports/components/import-history.tsx`
- Create: `features/imports/components/import-data-page.tsx`

- [ ] **Step 1: Criar card de upload**

Create `features/imports/components/import-upload-card.tsx`:

```tsx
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
```

- [ ] **Step 2: Criar card de etapas**

Create `features/imports/components/import-steps-card.tsx`:

```tsx
import { CheckCircle2 } from "lucide-react";

const steps = ["Baixe o modelo", "Preencha os dados", "Envie o arquivo", "Revise a previa", "Confirme a importacao"];

export function ImportStepsCard() {
  return (
    <aside className="rounded-2xl border border-border bg-card p-4 shadow-sm md:p-6">
      <h2 className="text-lg font-semibold tracking-tight">Como funciona</h2>
      <ol className="mt-4 grid gap-3">
        {steps.map((step, index) => (
          <li key={step} className="flex items-center gap-3 text-sm">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
              {index + 1}
            </span>
            <span>{step}</span>
          </li>
        ))}
      </ol>
      <div className="mt-5 flex items-start gap-2 rounded-2xl bg-muted p-3 text-sm text-muted-foreground">
        <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600" />
        <p>Todos os registros serao vinculados automaticamente ao seu salao.</p>
      </div>
    </aside>
  );
}
```

- [ ] **Step 3: Criar preview responsivo**

Create `features/imports/components/import-preview.tsx`:

```tsx
"use client";

import { AlertTriangle, CheckCircle2 } from "lucide-react";
import { useState } from "react";

import type { ImportSessionDetail } from "../types";

const labels = { customers: "Clientes", categories: "Categorias", services: "Servicos", packages: "Pacotes" } as const;

type Props = {
  session: ImportSessionDetail;
  onConfirmed: () => void;
};

export function ImportPreview({ session, onConfirmed }: Props) {
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const hasErrors = session.error_count > 0 || session.status === "failed_validation";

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
        <div>
          <h2 className="text-lg font-semibold tracking-tight">Previa da importacao</h2>
          <p className="mt-1 text-sm text-muted-foreground">Arquivo: {session.file_name}</p>
        </div>
        <span className="w-fit rounded-full bg-muted px-3 py-1 text-xs font-semibold text-muted-foreground">{session.status}</span>
      </div>

      <div className="mt-5 grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-4">
        {Object.entries(labels).map(([key, label]) => {
          const item = session.summary[key as keyof typeof labels];
          return (
            <div key={key} className="rounded-2xl border border-border bg-background p-4">
              <p className="text-sm font-semibold">{label}</p>
              <p className="mt-2 text-2xl font-semibold">{item?.total ?? 0}</p>
              <p className="mt-1 text-xs text-muted-foreground">{item?.errors ?? 0} erros · {item?.warnings ?? 0} avisos</p>
            </div>
          );
        })}
      </div>

      <div className="mt-5 grid gap-3">
        {session.rows.slice(0, 80).map((row) => (
          <article key={row.id} className="rounded-2xl border border-border bg-background p-4">
            <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
              <div>
                <p className="text-sm font-semibold">{row.sheet_name} · linha {row.row_number}</p>
                <p className="text-xs text-muted-foreground">Status: {row.status}</p>
              </div>
              {row.status === "error" ? <AlertTriangle className="size-5 text-destructive" /> : <CheckCircle2 className="size-5 text-emerald-600" />}
            </div>
            {row.messages.length > 0 && (
              <ul className="mt-3 grid gap-2">
                {row.messages.map((message, index) => (
                  <li key={`${row.id}-${index}`} className="rounded-xl bg-muted px-3 py-2 text-sm text-muted-foreground">
                    {message.field}: {message.reason}
                  </li>
                ))}
              </ul>
            )}
          </article>
        ))}
      </div>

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
```

- [ ] **Step 4: Criar historico responsivo**

Create `features/imports/components/import-history.tsx`:

```tsx
"use client";

import { useImportHistory } from "../hooks/use-import-history";

export function ImportHistory() {
  const { data, isLoading } = useImportHistory();

  return (
    <section className="rounded-2xl border border-border bg-card p-4 shadow-sm md:p-6">
      <h2 className="text-lg font-semibold tracking-tight">Historico</h2>
      {isLoading && <p className="mt-3 text-sm text-muted-foreground">Carregando historico...</p>}
      <div className="mt-4 grid gap-3">
        {(data?.imports ?? []).map((item) => (
          <article key={item.id} className="rounded-2xl border border-border bg-background p-4">
            <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold">{item.file_name}</p>
                <p className="text-xs text-muted-foreground">{new Date(item.created_at).toLocaleString("pt-BR")}</p>
              </div>
              <span className="w-fit rounded-full bg-muted px-3 py-1 text-xs font-semibold text-muted-foreground">{item.status}</span>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2 text-xs text-muted-foreground md:grid-cols-4">
              <span>Criados: {item.created_count}</span>
              <span>Atualizados: {item.updated_count}</span>
              <span>Ignorados: {item.ignored_count}</span>
              <span>Erros: {item.error_count}</span>
            </div>
          </article>
        ))}
        {!isLoading && (data?.imports ?? []).length === 0 && <p className="text-sm text-muted-foreground">Nenhuma importacao realizada ainda.</p>}
      </div>
    </section>
  );
}
```

- [ ] **Step 5: Criar pagina client orquestradora**

Create `features/imports/components/import-data-page.tsx`:

```tsx
"use client";

import { Download } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { useImportSession } from "../hooks/use-import-session";
import { ImportHistory } from "./import-history";
import { ImportPreview } from "./import-preview";
import { ImportStepsCard } from "./import-steps-card";
import { ImportUploadCard } from "./import-upload-card";

export function ImportDataPage() {
  const queryClient = useQueryClient();
  const [sessionId, setSessionId] = useState<string | null>(null);
  const session = useImportSession(sessionId);

  const refreshAfterConfirm = () => {
    void queryClient.invalidateQueries({ queryKey: ["import-history"] });
    void queryClient.invalidateQueries({ queryKey: ["import-session", sessionId] });
  };

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-4 md:gap-6">
      <header className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">Importar dados</h1>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">Traga clientes, categorias, servicos e pacotes por CSV ou Excel com validacao antes de gravar.</p>
        </div>
        <a
          href="/api/imports/template"
          className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full border border-border bg-card px-5 py-2 text-sm font-semibold transition-colors hover:bg-muted md:w-auto"
        >
          <Download className="size-4" />
          Baixar modelo Excel
        </a>
      </header>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
        <ImportUploadCard isUploading={session.isFetching} onUploaded={setSessionId} />
        <ImportStepsCard />
      </div>

      {session.isFetching && <p className="rounded-2xl border border-border bg-card p-4 text-sm text-muted-foreground">Carregando previa...</p>}
      {session.data && <ImportPreview session={session.data} onConfirmed={refreshAfterConfirm} />}
      <ImportHistory />
    </div>
  );
}
```

- [ ] **Step 6: Verificar TypeScript/UI**

Run:

```bash
npm run build
```

Expected: build sem erros novos nos componentes.

- [ ] **Step 7: Commit**

Run:

```bash
git add features/imports/components features/imports/index.ts
git commit -m "feat: add import data ui"
```

Expected: commit criado.

---

## Task 14: Pagina Admin e Navegacao

**Files:**
- Create: `app/(dashboard)/importar-dados/page.tsx`
- Modify: `components/lumy/dashboard-shell.tsx`

- [ ] **Step 1: Criar pagina server protegida por admin**

Create `app/(dashboard)/importar-dados/page.tsx`:

```tsx
import { redirect } from "next/navigation";

import { ImportDataPage } from "@/features/imports";
import { getViewerRole } from "@/lib/supabase/get-viewer-role";

export default async function ImportarDadosPage() {
  const viewerRole = await getViewerRole();

  if (viewerRole !== "admin") {
    redirect("/dashboard");
  }

  return <ImportDataPage />;
}
```

- [ ] **Step 2: Adicionar item em Administracao**

Modify imports in `components/lumy/dashboard-shell.tsx` to include `DatabaseZap` from `lucide-react`, then change `adminNavItems`:

```tsx
const adminNavItems = [
  { href: "/usuarios", label: "Usuários", icon: Settings },
  { href: "/importar-dados", label: "Importar dados", icon: DatabaseZap },
];
```

Expected: link aparece somente dentro do bloco `viewerRole === "admin"` já existente.

- [ ] **Step 3: Verificar build**

Run:

```bash
npm run build
```

Expected: build sem erro novo de import de icone ou pagina.

- [ ] **Step 4: Commit**

Run:

```bash
git add 'app/(dashboard)/importar-dados/page.tsx' components/lumy/dashboard-shell.tsx
git commit -m "feat: expose imports in administration"
```

Expected: commit criado.

---

## Task 15: Regras de Duplicidade e Relacionamentos na Validacao

**Files:**
- Modify: `features/imports/server/validate-session.ts`
- Modify: `features/imports/server/validate-session.test.ts`

- [ ] **Step 1: Expandir teste com relacionamentos e duplicados em memoria**

Append to `features/imports/server/validate-session.test.ts` before `console.log`:

```ts
const relationErrors = buildPreviewRows([
  { entityType: "packages", sheetName: "Pacotes", rowNumber: 2, payload: { nome: "Combo", servicos_nomes: "Servico inexistente", preco: "100" } },
]);
assert.equal(relationErrors.previewRows[0].status, "error");
assert.equal(relationErrors.previewRows[0].messages.some((m) => m.field === "servicos_nomes"), true);
```

- [ ] **Step 2: Rodar teste e confirmar falha**

Run:

```bash
npx tsx features/imports/server/validate-session.test.ts
```

Expected: FAIL porque pacote ainda nao valida existencia do servico dentro do arquivo.

- [ ] **Step 3: Atualizar buildPreviewRows para validar referencias no arquivo**

Modify `features/imports/server/validate-session.ts` inside `buildPreviewRows` after the initial `previewRows.push` loop by adding a second pass before return:

```ts
  const categoryNames = new Set(
    previewRows
      .filter((row) => row.entity_type === "categories" && row.status !== "error")
      .map((row) => normalizeNameKey((row.normalized_payload as { name?: string }).name))
  );
  const serviceNames = new Set(
    previewRows
      .filter((row) => row.entity_type === "services" && row.status !== "error")
      .map((row) => normalizeNameKey((row.normalized_payload as { name?: string }).name))
  );

  for (const row of previewRows) {
    if (row.entity_type === "services" && row.status !== "error") {
      const payload = row.normalized_payload as { category_name?: string | null };
      if (payload.category_name && !categoryNames.has(normalizeNameKey(payload.category_name))) {
        row.status = "error";
        row.messages.push({ severity: "error", entityType: "services", sheetName: row.sheet_name, rowNumber: row.row_number, field: "categoria_nome", reason: "Categoria nao existe no arquivo; sera validada tambem contra o banco na confirmacao" });
        summary.services.errors += 1;
        summary.services.valid = Math.max(0, summary.services.valid - 1);
        errorCount += 1;
      }
    }

    if (row.entity_type === "packages" && row.status !== "error") {
      const payload = row.normalized_payload as { service_names?: string[] };
      const missing = (payload.service_names ?? []).filter((name) => !serviceNames.has(normalizeNameKey(name)));
      if (missing.length > 0) {
        row.status = "error";
        row.messages.push({ severity: "error", entityType: "packages", sheetName: row.sheet_name, rowNumber: row.row_number, field: "servicos_nomes", reason: `Servicos nao encontrados no arquivo: ${missing.join(", ")}` });
        summary.packages.errors += 1;
        summary.packages.valid = Math.max(0, summary.packages.valid - 1);
        errorCount += 1;
      }
    }
  }
```

- [ ] **Step 4: Rodar teste e confirmar passe**

Run:

```bash
npx tsx features/imports/server/validate-session.test.ts
```

Expected: PASS e imprime `validate-session ok`.

- [ ] **Step 5: Commit**

Run:

```bash
git add features/imports/server/validate-session.ts features/imports/server/validate-session.test.ts
git commit -m "feat: validate import relationships"
```

Expected: commit criado.

---

## Task 16: Verificacao Completa

**Files:**
- Read/verify only unless fixes needed.

- [ ] **Step 1: Rodar testes de importacao**

Run:

```bash
npm run test:imports
```

Expected: PASS com logs `normalizers ok`, `schemas ok`, `parse-file ok`, `validate-session ok`, `confirm-session ok`.

- [ ] **Step 2: Rodar lint**

Run:

```bash
npm run lint
```

Expected: PASS. Se falhar em arquivos de importacao, corrigir e commitar. Se falhar por problema preexistente fora do escopo, registrar no resultado final.

- [ ] **Step 3: Rodar build**

Run:

```bash
npm run build
```

Expected: PASS. Se falhar por imports/types do modulo novo, corrigir antes de concluir.

- [ ] **Step 4: Aplicar migration local/remota conforme ambiente do projeto**

Run:

```bash
supabase migration list --local
```

Expected: lista inclui `072_create_import_sessions.sql`. Para aplicar, usar fluxo normal do projeto (`supabase db push`) somente com ambiente Supabase linkado e aprovado.

- [ ] **Step 5: Validar responsividade manual com dev server**

Run:

```bash
npm run dev
```

Then open `/importar-dados` as admin and validate:

```text
320px: cards empilhados, botoes full width ou com largura segura, sem overflow horizontal, controles >=44px.
768px: layout continua legivel, grid de resumo com 2 colunas, menu acessivel.
1024px+: upload + etapas em duas colunas, preview/historico legiveis, sem overflow horizontal.
Mobile: historico e previa aparecem como cards, nao tabela.
```

Expected: todos os criterios do `RESPONSIVIDADE.md` atendidos.

- [ ] **Step 6: Testar fluxo funcional minimo**

Manual:

```text
1. Login como admin.
2. Abrir Administracao > Importar dados.
3. Baixar modelo Excel.
4. Enviar modelo preenchido com 1 categoria, 1 servico e 1 pacote usando esse servico.
5. Ver previa sem erro bloqueante.
6. Confirmar importacao.
7. Conferir categoria, servico e pacote nas telas existentes.
8. Tentar confirmar a mesma sessao novamente e esperar erro `already_confirmed` sem duplicar dados.
9. Login como receptionist/professional e acessar /importar-dados; deve redirecionar para /dashboard.
```

Expected: fluxo completo funciona e usuarios nao-admin nao acessam.

- [ ] **Step 7: Commit final de ajustes**

Run only if verification changed files:

```bash
git add app features components supabase package.json package-lock.json
git commit -m "fix: harden import data flow"
```

Expected: commit criado apenas se houve correcoes.

---

## Self-Review

### Spec Coverage

- Clientes, categorias, servicos e pacotes: Tasks 3-15.
- Produtos fora da V1: mantido fora de tipos, parser, template e UI.
- `Administracao > Importar dados`: Task 14.
- Apenas admin: Tasks 8, 11, 14.
- Excel unico com abas: Tasks 6, 7.
- CSV por tipo: Tasks 6, 11, 13.
- Validar e prévia antes de gravar: Tasks 9, 11, 13.
- Estrategias de duplicados `block`, `ignore`, `update`: Tasks 1, 10, 11, 13.
- Historico simples: Tasks 2, 11, 12, 13.
- Multi-tenant por `salon_id` do perfil: Tasks 2, 8, 10, 11.
- Responsividade Lumy: Tasks 13, 16.
- Segurança e idempotência: Tasks 2, 8, 10, 11, 16.

### Placeholder Scan

Nenhum marcador de trabalho indefinido foi deixado. Cada tarefa tem arquivo, codigo ou comando, resultado esperado e commit.

### Type Consistency

Tipos `ImportEntityType`, `ImportDuplicateStrategy`, `ImportSessionDetail`, `ImportSessionRow` sao definidos em Task 3 e usados com os mesmos nomes nas Tasks 4-15. Rotas dinamicas usam `RouteContext` conforme Next.js 16 docs locais.
