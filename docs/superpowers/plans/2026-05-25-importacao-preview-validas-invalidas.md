# Import Preview Validation Tabs Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the import preview row dump with a summary and tabs for invalid, valid, and warning rows.

**Architecture:** Keep backend unchanged. Add a small pure helper next to the component to partition rows and pick the default tab, then render the same `session.rows` in tabbed, responsive cards.

**Tech Stack:** Next.js App Router, React 19 client components, TypeScript, Tailwind CSS, `tsx` assertion tests, ESLint.

---

### Task 1: Preview Row Grouping Helper

**Files:**
- Modify: `features/imports/components/import-preview.tsx`
- Create: `features/imports/components/import-preview.test.ts`

- [ ] **Step 1: Write the failing test**

Create `features/imports/components/import-preview.test.ts`:

```ts
import assert from "node:assert/strict";

import { buildImportPreviewGroups } from "./import-preview";
import type { ImportSessionRow } from "../types";

function row(id: string, status: ImportSessionRow["status"]): ImportSessionRow {
  return {
    id,
    entity_type: "customers",
    sheet_name: "Clientes",
    row_number: Number(id),
    status,
    payload: { nome: `Cliente ${id}` },
    normalized_payload: { name: `Cliente ${id}` },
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
```

- [ ] **Step 2: Run test to verify it fails**

Run:

```bash
npx tsx features/imports/components/import-preview.test.ts
```

Expected: FAIL with `buildImportPreviewGroups is not a function`.

- [ ] **Step 3: Add helper and exported types**

In `features/imports/components/import-preview.tsx`, before `export function ImportPreview`, add:

```ts
type PreviewTab = "invalid" | "valid" | "warning";

export function buildImportPreviewGroups(rows: ImportSessionDetail["rows"]) {
  const invalidRows = rows.filter((row) => row.status === "error");
  const validRows = rows.filter((row) => row.status === "valid");
  const warningRows = rows.filter((row) => row.status === "warning");

  const defaultTab: PreviewTab = invalidRows.length > 0 ? "invalid" : "valid";

  return {
    totalCount: rows.length,
    validRows,
    invalidRows,
    warningRows,
    defaultTab,
  };
}
```

- [ ] **Step 4: Run test to verify it passes**

Run:

```bash
npx tsx features/imports/components/import-preview.test.ts
```

Expected: PASS, no output.

### Task 2: Summary Cards and Tabs

**Files:**
- Modify: `features/imports/components/import-preview.tsx`

- [ ] **Step 1: Add tab state and derived groups**

Inside `ImportPreview`, replace:

```ts
const hasErrors = session.error_count > 0 || session.status === "failed_validation";
```

with:

```ts
const groups = buildImportPreviewGroups(session.rows);
const [activeTab, setActiveTab] = useState(groups.defaultTab);
const hasErrors = groups.invalidRows.length > 0 || session.status === "failed_validation";
const activeRows =
  activeTab === "invalid" ? groups.invalidRows : activeTab === "warning" ? groups.warningRows : groups.validRows;
```

- [ ] **Step 2: Replace entity summary grid with validation summary**

Replace the existing `Object.entries(labels)` summary block with:

```tsx
<div className="mt-5 grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-4">
  <SummaryCard label="Total de linhas" value={groups.totalCount} tone="neutral" />
  <SummaryCard label="Linhas validas" value={groups.validRows.length} tone="success" />
  <SummaryCard label="Nao validas" value={groups.invalidRows.length} tone="danger" />
  <SummaryCard label="Avisos" value={groups.warningRows.length} tone="warning" />
</div>
```

Add below `buildImportPreviewGroups`:

```tsx
function SummaryCard({ label, value, tone }: { label: string; value: number; tone: "neutral" | "success" | "danger" | "warning" }) {
  const toneClass = {
    neutral: "border-border bg-background text-foreground",
    success: "border-emerald-200 bg-emerald-50 text-emerald-700",
    danger: "border-destructive/30 bg-destructive/10 text-destructive",
    warning: "border-amber-200 bg-amber-50 text-amber-700",
  }[tone];

  return (
    <div className={`rounded-2xl border p-4 ${toneClass}`}>
      <p className="text-sm font-semibold">{label}</p>
      <p className="mt-2 text-2xl font-semibold">{value}</p>
    </div>
  );
}
```

- [ ] **Step 3: Add tab controls**

Below summary cards, add:

```tsx
<div className="mt-5 flex flex-col gap-2 sm:flex-row">
  <PreviewTabButton active={activeTab === "invalid"} count={groups.invalidRows.length} label="Nao validas" onClick={() => setActiveTab("invalid")} />
  <PreviewTabButton active={activeTab === "valid"} count={groups.validRows.length} label="Validas" onClick={() => setActiveTab("valid")} />
  {groups.warningRows.length > 0 && (
    <PreviewTabButton active={activeTab === "warning"} count={groups.warningRows.length} label="Avisos" onClick={() => setActiveTab("warning")} />
  )}
</div>
```

Add below `SummaryCard`:

```tsx
function PreviewTabButton({ active, count, label, onClick }: { active: boolean; count: number; label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`min-h-11 rounded-full border px-4 py-2 text-sm font-semibold transition-colors ${
        active ? "border-primary bg-primary text-primary-foreground" : "border-border bg-background text-muted-foreground hover:bg-muted"
      }`}
    >
      {label} ({count})
    </button>
  );
}
```

### Task 3: Responsive Row Cards

**Files:**
- Modify: `features/imports/components/import-preview.tsx`

- [ ] **Step 1: Replace row list**

Replace:

```tsx
<div className="mt-5 grid gap-3">
  {session.rows.slice(0, 80).map((row) => (
    ...
  ))}
</div>
```

with:

```tsx
<div className="mt-5 grid gap-3">
  {activeRows.length === 0 && (
    <p className="rounded-2xl border border-border bg-background p-4 text-sm text-muted-foreground">
      Nenhuma linha nesta categoria.
    </p>
  )}
  {activeRows.slice(0, 80).map((row) => (
    <PreviewRowCard key={row.id} row={row} />
  ))}
</div>
```

- [ ] **Step 2: Add row card component**

Add below `PreviewTabButton`:

```tsx
function PreviewRowCard({ row }: { row: ImportSessionDetail["rows"][number] }) {
  const isError = row.status === "error";
  const isWarning = row.status === "warning";

  return (
    <article className="rounded-2xl border border-border bg-background p-4">
      <div className="flex flex-col gap-2 md:flex-row md:items-start md:justify-between">
        <div>
          <p className="text-sm font-semibold">
            {row.sheet_name} · linha {row.row_number}
          </p>
          <p className="text-xs text-muted-foreground">Status: {row.status}</p>
        </div>
        {isError ? <AlertTriangle className="size-5 text-destructive" /> : <CheckCircle2 className={`size-5 ${isWarning ? "text-amber-600" : "text-emerald-600"}`} />}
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

      <details className="mt-3 rounded-xl border border-border bg-muted/30 px-3 py-2">
        <summary className="min-h-11 cursor-pointer py-2 text-sm font-semibold">Ver dados normalizados</summary>
        <pre className="overflow-x-auto whitespace-pre-wrap break-words text-xs text-muted-foreground">
          {JSON.stringify(row.normalized_payload, null, 2)}
        </pre>
      </details>
    </article>
  );
}
```

### Task 4: Verification

**Files:**
- Verify: `features/imports/components/import-preview.tsx`
- Verify: `features/imports/components/import-preview.test.ts`

- [ ] **Step 1: Run helper test**

Run:

```bash
npx tsx features/imports/components/import-preview.test.ts
```

Expected: PASS, no output.

- [ ] **Step 2: Run TypeScript**

Run:

```bash
npx tsc --noEmit
```

Expected: exit 0.

- [ ] **Step 3: Run scoped lint**

Run:

```bash
npx eslint features/imports/components/import-preview.tsx features/imports/components/import-preview.test.ts
```

Expected: exit 0.

- [ ] **Step 4: Responsive check**

Inspect the component classes:

- Summary grid uses `grid-cols-1 md:grid-cols-2 lg:grid-cols-4`.
- Tabs use `flex flex-col ... sm:flex-row`, no forced wide row on 320px.
- Tab buttons and details summary use `min-h-11`.
- Row cards use stacked mobile layout and `md:flex-row` only on wider screens.

Expected: requirements in `RESPONSIVIDADE.md` are met for this component.
