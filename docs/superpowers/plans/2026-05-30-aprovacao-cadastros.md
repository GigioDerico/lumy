# Aprovação de Cadastros — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Bloquear acesso imediato de novos cadastros, exibir tela de espera, e permitir que o admin de plataforma aprove com atribuição de plano e envio de e-mail via Resend.

**Architecture:** Adiciona `salons.status` (`pending`/`active`) como gate de acesso. O dashboard layout redireciona pendentes para `/aguardando-aprovacao`. O painel `/admin/empresas` ganha seção de aprovação com modal de seleção de plano. A action `approve-salon` seta status, atribui plano e dispara e-mail via Resend (falha de e-mail não bloqueia aprovação).

**Tech Stack:** Next.js 15 App Router, Supabase (service role client), Resend (npm), TypeScript, server actions com `revalidatePath`.

---

## File Map

| Arquivo | Ação |
|---|---|
| `supabase/migrations/20260530000000_add_salon_status.sql` | CRIAR |
| `features/auth/actions/register.ts` | EDITAR — troca redirect |
| `app/(dashboard)/layout.tsx` | EDITAR — gate pending |
| `app/(auth)/aguardando-aprovacao/page.tsx` | CRIAR |
| `features/admin/types.ts` | EDITAR — `status` em `AdminSalonRow` |
| `features/admin/server/list-salons.ts` | EDITAR — inclui `status` |
| `features/admin/lib/send-approval-email.ts` | CRIAR |
| `features/admin/actions/approve-salon.ts` | CRIAR |
| `features/admin/actions/approve-salon.test.ts` | CRIAR |
| `features/admin/components/approve-salon-modal.tsx` | CRIAR |
| `features/admin/components/salon-table.tsx` | EDITAR — seções + botão Aprovar |

---

## Task 1: Migração DB — `salons.status`

**Files:**
- Create: `supabase/migrations/20260530000000_add_salon_status.sql`

- [ ] **Step 1: Criar arquivo de migração**

```sql
-- supabase/migrations/20260530000000_add_salon_status.sql
ALTER TABLE public.salons
  ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'pending'
  CHECK (status IN ('pending', 'active'));

-- Salões existentes ficam ativos imediatamente
UPDATE public.salons SET status = 'active';
```

- [ ] **Step 2: Aplicar no Supabase remoto via MCP**

Usar `mcp__supabase__apply_migration` com o SQL acima. Confirmar que retorna `success: true`.

- [ ] **Step 3: Verificar coluna criada**

```sql
SELECT column_name, data_type, column_default
FROM information_schema.columns
WHERE table_name = 'salons' AND column_name = 'status';
```

Esperado: linha com `column_default = 'pending'`.

- [ ] **Step 4: Commit**

```bash
git add supabase/migrations/20260530000000_add_salon_status.sql
git commit -m "feat(db): add salons.status for registration approval flow"
```

---

## Task 2: Redirecionar registro para página de espera

**Files:**
- Modify: `features/auth/actions/register.ts:84`

- [ ] **Step 1: Trocar redirect no final da action**

Em `features/auth/actions/register.ts`, linha com `redirect("/dashboard")`, mudar para:

```ts
redirect("/aguardando-aprovacao");
```

- [ ] **Step 2: Verificar manualmente**

Abrir `/register` no browser, criar conta de teste → confirmar redirect para `/aguardando-aprovacao` (a página ainda não existe, vai dar 404 — ok por enquanto).

- [ ] **Step 3: Commit**

```bash
git add features/auth/actions/register.ts
git commit -m "feat(auth): redirect new registrations to pending approval page"
```

---

## Task 3: Gate no dashboard layout

**Files:**
- Modify: `app/(dashboard)/layout.tsx`

- [ ] **Step 1: Adicionar query de `salon.status` após buscar profile**

Em `app/(dashboard)/layout.tsx`, após o bloco que busca `profile` (atualmente termina em `}>`), adicionar antes do bloco que usa `enabledModules`:

```ts
  // Gate: salão pendente de aprovação
  if (profile?.salon_id) {
    const { data: salon } = await supabase
      .from("salons")
      .select("status")
      .eq("id", profile.salon_id)
      .maybeSingle<{ status: string }>();

    if (salon?.status === "pending") {
      redirect("/aguardando-aprovacao");
    }
  }
```

Colocar esse bloco **após** a declaração de `profile` e **antes** da linha `const enabledModules = ...`.

- [ ] **Step 2: Verificar tipos**

`salon.status` é `string` — o check `=== "pending"` funciona. Não é necessário tipar como union aqui.

- [ ] **Step 3: Commit**

```bash
git add "app/(dashboard)/layout.tsx"
git commit -m "feat(dashboard): gate pending salons to approval waiting page"
```

---

## Task 4: Página `/aguardando-aprovacao`

**Files:**
- Create: `app/(auth)/aguardando-aprovacao/page.tsx`

A página fica dentro do grupo `(auth)` para reutilizar o layout existente (fundo branco, card centralizado, LumyLogo).

- [ ] **Step 1: Criar a página**

```tsx
// app/(auth)/aguardando-aprovacao/page.tsx
import { redirect } from "next/navigation";
import { Clock } from "lucide-react";
import type { Metadata } from "next";

import { createServerClient, createServiceRoleClient } from "@/lib/supabase/server";
import { LogoutButton } from "@/features/auth/components/logout-button";

export const metadata: Metadata = {
  title: "Aguardando Aprovação | Lumy",
};

export default async function AguardandoAprovacaoPage() {
  const supabase = await createServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const admin = createServiceRoleClient();

  const { data: profile } = await admin
    .from("profiles")
    .select("name, salon_id")
    .eq("user_id", user.id)
    .maybeSingle<{ name: string; salon_id: string }>();

  if (!profile?.salon_id) {
    redirect("/login");
  }

  const { data: salon } = await admin
    .from("salons")
    .select("name, status")
    .eq("id", profile.salon_id)
    .maybeSingle<{ name: string; status: string }>();

  // Se já aprovado, mandar para o dashboard
  if (salon?.status === "active") {
    redirect("/dashboard");
  }

  return (
    <div className="flex flex-col items-center gap-6 text-center">
      <div className="flex size-16 items-center justify-center rounded-full bg-primary/10">
        <Clock className="size-8 text-primary" />
      </div>

      <div className="space-y-2">
        <h1 className="text-2xl font-semibold tracking-tight">Cadastro enviado com sucesso!</h1>
        <p className="text-sm text-muted-foreground">
          Sua conta está aguardando aprovação. Você receberá um e-mail assim que nossa equipe liberar o acesso.
        </p>
      </div>

      <div className="w-full rounded-2xl border border-border/60 bg-muted/40 px-4 py-3 text-left text-sm">
        <p className="font-medium">{salon?.name}</p>
        <p className="text-muted-foreground">{user.email}</p>
      </div>

      <LogoutButton className="mt-2" />
    </div>
  );
}
```

- [ ] **Step 2: Testar navegação**

Registrar conta nova → confirmar que aterrissa em `/aguardando-aprovacao` com nome do salão e e-mail corretos. Tentar navegar para `/dashboard` diretamente → confirmar redirect de volta para `/aguardando-aprovacao`.

- [ ] **Step 3: Commit**

```bash
git add "app/(auth)/aguardando-aprovacao/page.tsx"
git commit -m "feat(auth): add /aguardando-aprovacao waiting page"
```

---

## Task 5: Admin types + list-salons

**Files:**
- Modify: `features/admin/types.ts`
- Modify: `features/admin/server/list-salons.ts`

- [ ] **Step 1: Adicionar `status` ao `AdminSalonRow`**

Em `features/admin/types.ts`, no tipo `AdminSalonRow`:

```ts
export type AdminSalonRow = {
  id: string;
  name: string;
  created_at: string;
  user_count: number;
  modules_enabled: number;
  modules_total: number;
  plan_name: string | null;
  status: "pending" | "active";
};
```

- [ ] **Step 2: Incluir `status` na query de `listSalonsForAdmin`**

Em `features/admin/server/list-salons.ts`:

1. No tipo `SalonAggregate`, adicionar `status: string`:

```ts
type SalonAggregate = {
  id: string;
  name: string;
  created_at: string;
  plan_id: string | null;
  status: string;
  plans: { name: string } | null;
  profiles: { count: number }[];
  salon_modules: { enabled: boolean; module_key: string }[];
};
```

2. Na query `.select(...)`, adicionar `status`:

```ts
supabase
  .from("salons")
  .select("id, name, created_at, plan_id, status, plans(name), profiles(count), salon_modules(enabled, module_key)")
```

3. No `.map<AdminSalonRow>`, adicionar o campo:

```ts
return {
  id: s.id,
  name: s.name,
  created_at: s.created_at,
  user_count: s.profiles[0]?.count ?? 0,
  modules_enabled: enabledCount,
  modules_total: totalModules,
  plan_name: s.plans?.name ?? null,
  status: (s.status === "pending" ? "pending" : "active") as "pending" | "active",
};
```

- [ ] **Step 3: Commit**

```bash
git add features/admin/types.ts features/admin/server/list-salons.ts
git commit -m "feat(admin): expose salon status in list-salons and types"
```

---

## Task 6: Instalar Resend e criar helper de e-mail

**Files:**
- Create: `features/admin/lib/send-approval-email.ts`

- [ ] **Step 1: Instalar Resend**

```bash
pnpm add resend
```

Esperado: `resend` aparece em `dependencies` no `package.json`.

- [ ] **Step 2: Adicionar `RESEND_API_KEY` no `.env.local`**

```
RESEND_API_KEY=re_xxxxxxxxxxxxxxxxxxxxxxxx
```

Obter a chave em https://resend.com/api-keys (criar conta free se necessário).

- [ ] **Step 3: Criar helper**

```ts
// features/admin/lib/send-approval-email.ts
import { Resend } from "resend";

const resend = new Resend(process.env.RESEND_API_KEY);

interface SendApprovalEmailParams {
  to: string;
  userName: string;
  salonName: string;
}

export async function sendApprovalEmail({
  to,
  userName,
  salonName,
}: SendApprovalEmailParams): Promise<void> {
  const { error } = await resend.emails.send({
    from: "Lumy <noreply@lumy.com.br>",
    to,
    subject: "Sua conta no Lumy foi aprovada! 🎉",
    html: `
      <div style="font-family: Inter, sans-serif; max-width: 520px; margin: 0 auto; padding: 32px 24px;">
        <h1 style="font-size: 22px; font-weight: 600; color: #1a1a1a; margin-bottom: 8px;">
          Sua conta foi aprovada!
        </h1>
        <p style="color: #555; font-size: 15px; line-height: 1.6; margin-bottom: 24px;">
          Olá, ${userName}! O salão <strong>${salonName}</strong> foi aprovado e já está ativo no Lumy.
          Acesse agora para começar a usar o sistema.
        </p>
        <a
          href="https://app.lumy.com.br/dashboard"
          style="display: inline-block; background: #6F2D5C; color: #fff; text-decoration: none;
                 padding: 12px 24px; border-radius: 8px; font-size: 15px; font-weight: 600;"
        >
          Acessar o Lumy
        </a>
        <p style="color: #999; font-size: 13px; margin-top: 32px;">
          Qualquer dúvida, entre em contato com nosso suporte.
        </p>
      </div>
    `,
  });

  if (error) {
    console.error("[sendApprovalEmail] Resend error:", error);
  }
}
```

- [ ] **Step 4: Commit**

```bash
git add features/admin/lib/send-approval-email.ts package.json pnpm-lock.yaml
git commit -m "feat(admin): add Resend email helper for salon approval"
```

---

## Task 7: Server action `approve-salon`

**Files:**
- Create: `features/admin/actions/approve-salon.ts`
- Create: `features/admin/actions/approve-salon.test.ts`

- [ ] **Step 1: Escrever teste de importação**

```ts
// features/admin/actions/approve-salon.test.ts
import assert from "node:assert/strict";
import { approveSalon } from "./approve-salon";

assert.equal(typeof approveSalon, "function");
```

- [ ] **Step 2: Rodar teste — confirmar falha**

```bash
cd "/Users/giorgioderico/Projetos/Saas Beleza/lumy" && tsx features/admin/actions/approve-salon.test.ts
```

Esperado: erro `Cannot find module './approve-salon'`.

- [ ] **Step 3: Criar a action**

```ts
// features/admin/actions/approve-salon.ts
"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { createServiceRoleClient } from "@/lib/supabase/server";
import { isPlatformAdmin } from "@/lib/admin/is-platform-admin";
import { sendApprovalEmail } from "../lib/send-approval-email";
import type { AdminActionResult } from "../types";

const ApproveSchema = z.object({
  salonId: z.string().uuid(),
  planId: z.string().min(1),
});

export type ApproveSalonError = "UNAUTHORIZED" | "VALIDATION_ERROR" | "DB_ERROR" | "NOT_FOUND";

export async function approveSalon(
  input: unknown,
): Promise<AdminActionResult<ApproveSalonError>> {
  if (!(await isPlatformAdmin())) {
    return { success: false, error: "UNAUTHORIZED" };
  }

  const parsed = ApproveSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: "VALIDATION_ERROR" };
  }

  const { salonId, planId } = parsed.data;
  const admin = createServiceRoleClient();

  const { error: updateError, count } = await admin
    .from("salons")
    .update({ status: "active", plan_id: planId })
    .eq("id", salonId)
    .eq("status", "pending");

  if (updateError) {
    console.error("[approveSalon] DB error:", updateError);
    return { success: false, error: "DB_ERROR" };
  }

  if (count === 0) {
    return { success: false, error: "NOT_FOUND" };
  }

  // Buscar e-mail e nome do admin do salão para enviar notificação
  try {
    const { data: profile } = await admin
      .from("profiles")
      .select("name, user_id")
      .eq("salon_id", salonId)
      .eq("role", "admin")
      .maybeSingle<{ name: string; user_id: string }>();

    if (profile?.user_id) {
      const { data: authUser } = await admin.auth.admin.getUserById(profile.user_id);
      const email = authUser?.user?.email;
      if (email) {
        await sendApprovalEmail({
          to: email,
          userName: profile.name,
          salonName: "", // preenchido abaixo
        });
      }
    }
  } catch (emailErr) {
    console.error("[approveSalon] Email dispatch failed (non-blocking):", emailErr);
  }

  revalidatePath("/admin/empresas");
  return { success: true };
}
```

> **Nota:** o `salonName` está vazio no snippet acima — corrigir no próximo step.

- [ ] **Step 4: Corrigir para buscar `salonName` junto com o profile**

Substituir o bloco `try` por:

```ts
  try {
    const [{ data: salon }, { data: profile }] = await Promise.all([
      admin
        .from("salons")
        .select("name")
        .eq("id", salonId)
        .maybeSingle<{ name: string }>(),
      admin
        .from("profiles")
        .select("name, user_id")
        .eq("salon_id", salonId)
        .eq("role", "admin")
        .maybeSingle<{ name: string; user_id: string }>(),
    ]);

    if (profile?.user_id) {
      const { data: authUser } = await admin.auth.admin.getUserById(profile.user_id);
      const email = authUser?.user?.email;
      if (email) {
        await sendApprovalEmail({
          to: email,
          userName: profile.name,
          salonName: salon?.name ?? "",
        });
      }
    }
  } catch (emailErr) {
    console.error("[approveSalon] Email dispatch failed (non-blocking):", emailErr);
  }
```

- [ ] **Step 5: Rodar teste — confirmar passa**

```bash
cd "/Users/giorgioderico/Projetos/Saas Beleza/lumy" && tsx features/admin/actions/approve-salon.test.ts
```

Esperado: sem output (passa silenciosamente).

- [ ] **Step 6: Commit**

```bash
git add features/admin/actions/approve-salon.ts features/admin/actions/approve-salon.test.ts
git commit -m "feat(admin): add approveSalon server action with email notification"
```

---

## Task 8: Modal de aprovação `ApproveSalonModal`

**Files:**
- Create: `features/admin/components/approve-salon-modal.tsx`

- [ ] **Step 1: Criar componente**

```tsx
// features/admin/components/approve-salon-modal.tsx
"use client";

import { useState, useTransition } from "react";

import { approveSalon } from "../actions/approve-salon";
import type { AdminPlanRow } from "../types";

interface ApproveSalonModalProps {
  salonId: string;
  salonName: string;
  plans: Pick<AdminPlanRow, "id" | "name">[];
  onClose: () => void;
}

export function ApproveSalonModal({
  salonId,
  salonName,
  plans,
  onClose,
}: ApproveSalonModalProps) {
  const [selectedPlanId, setSelectedPlanId] = useState("");
  const [error, setError] = useState("");
  const [isPending, startTransition] = useTransition();

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedPlanId) {
      setError("Selecione um plano para continuar.");
      return;
    }
    setError("");
    startTransition(async () => {
      const result = await approveSalon({ salonId, planId: selectedPlanId });
      if (result.success) {
        onClose();
      } else {
        setError(
          result.error === "NOT_FOUND"
            ? "Salão não encontrado ou já aprovado."
            : "Erro ao aprovar. Tente novamente.",
        );
      }
    });
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl">
        <h2 className="mb-1 text-base font-semibold text-[#1a1a1a]">Aprovar empresa</h2>
        <p className="mb-4 text-sm text-black/60">{salonName}</p>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1 block text-sm font-medium" htmlFor="plan-select">
              Plano
            </label>
            <select
              id="plan-select"
              value={selectedPlanId}
              onChange={(e) => { setSelectedPlanId(e.target.value); setError(""); }}
              className="w-full rounded-lg border border-black/20 px-3 py-2 text-sm outline-none focus:border-[#6F2D5C]"
            >
              <option value="">Selecione um plano…</option>
              {plans.map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
          </div>

          {error && <p className="text-sm text-red-600">{error}</p>}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg px-4 py-2 text-sm text-black/60 hover:bg-black/5"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isPending || !selectedPlanId}
              className="rounded-lg bg-[#6F2D5C] px-4 py-2 text-sm font-medium text-white disabled:opacity-50 hover:bg-[#5a2449]"
            >
              {isPending ? "Aprovando…" : "Confirmar aprovação"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Commit**

```bash
git add features/admin/components/approve-salon-modal.tsx
git commit -m "feat(admin): add ApproveSalonModal component"
```

---

## Task 9: Atualizar `SalonTable` com seções e botão de aprovação

**Files:**
- Modify: `features/admin/components/salon-table.tsx`

O componente vira `"use client"` para gerenciar o estado do modal. Recebe também `plans` como prop.

- [ ] **Step 1: Reescrever `salon-table.tsx`**

```tsx
// features/admin/components/salon-table.tsx
"use client";

import { useState } from "react";
import Link from "next/link";

import type { AdminSalonRow, AdminPlanRow } from "../types";
import { ApproveSalonModal } from "./approve-salon-modal";

interface SalonTableProps {
  rows: AdminSalonRow[];
  plans: Pick<AdminPlanRow, "id" | "name">[];
}

export function SalonTable({ rows, plans }: SalonTableProps) {
  const [approving, setApproving] = useState<AdminSalonRow | null>(null);

  const pending = rows.filter((r) => r.status === "pending");
  const active = rows.filter((r) => r.status === "active");

  return (
    <>
      {approving && (
        <ApproveSalonModal
          salonId={approving.id}
          salonName={approving.name}
          plans={plans}
          onClose={() => setApproving(null)}
        />
      )}

      {pending.length > 0 && (
        <section className="mb-8">
          <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-black/80">
            Aguardando aprovação
            <span className="rounded-full bg-orange-100 px-2 py-0.5 text-xs font-semibold text-orange-700">
              {pending.length}
            </span>
          </h2>
          <SalonRows rows={pending} onApprove={(row) => setApproving(row)} isPending />
        </section>
      )}

      <section>
        {pending.length > 0 && (
          <h2 className="mb-3 text-sm font-semibold text-black/80">Ativas</h2>
        )}
        {active.length === 0 ? (
          <p className="text-sm text-black/60">Nenhuma empresa ativa.</p>
        ) : (
          <SalonRows rows={active} onApprove={() => undefined} isPending={false} />
        )}
      </section>
    </>
  );
}

function SalonRows({
  rows,
  onApprove,
  isPending: isPendingSection,
}: {
  rows: AdminSalonRow[];
  onApprove: (row: AdminSalonRow) => void;
  isPending: boolean;
}) {
  if (rows.length === 0) return null;

  return (
    <>
      {/* Desktop */}
      <table className="hidden w-full border-collapse text-sm md:table">
        <thead>
          <tr className="border-b border-black/10 text-left text-xs uppercase text-black/60">
            <th className="py-2 pr-4">Empresa</th>
            <th className="py-2 pr-4">Criada em</th>
            <th className="py-2 pr-4">Plano</th>
            <th className="py-2 pr-4">Usuários</th>
            <th className="py-2 pr-4">Módulos ativos</th>
            <th className="py-2"></th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id} className="border-b border-black/5">
              <td className="py-3 pr-4 font-medium">
                {row.name}
                {isPendingSection && (
                  <span className="ml-2 rounded bg-orange-100 px-1.5 py-0.5 text-xs font-semibold text-orange-700">
                    Pendente
                  </span>
                )}
              </td>
              <td className="py-3 pr-4 text-black/70">
                {new Date(row.created_at).toLocaleDateString("pt-BR")}
              </td>
              <td className="py-3 pr-4">
                {row.plan_name ? (
                  <span className="rounded bg-[#6F2D5C]/10 px-2 py-0.5 text-xs font-medium text-[#6F2D5C]">
                    {row.plan_name}
                  </span>
                ) : (
                  <span className="text-black/40">—</span>
                )}
              </td>
              <td className="py-3 pr-4">{row.user_count}</td>
              <td className="py-3 pr-4">
                {row.modules_enabled}/{row.modules_total}
              </td>
              <td className="py-3 text-right">
                {isPendingSection ? (
                  <button
                    type="button"
                    onClick={() => onApprove(row)}
                    className="inline-flex min-h-11 items-center rounded-md bg-orange-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-orange-700"
                  >
                    Aprovar
                  </button>
                ) : (
                  <Link
                    href={`/admin/empresas/${row.id}`}
                    className="inline-flex min-h-11 items-center rounded-md bg-[#6F2D5C] px-4 py-2.5 text-white"
                  >
                    Gerenciar
                  </Link>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {/* Mobile */}
      <ul className="space-y-3 md:hidden">
        {rows.map((row) => (
          <li key={row.id} className="rounded-lg border border-black/10 bg-white p-4">
            <div className="mb-2 flex items-start justify-between gap-2">
              <p className="font-medium">{row.name}</p>
              {isPendingSection ? (
                <span className="shrink-0 rounded bg-orange-100 px-2 py-0.5 text-xs font-semibold text-orange-700">
                  Pendente
                </span>
              ) : row.plan_name ? (
                <span className="shrink-0 rounded bg-[#6F2D5C]/10 px-2 py-0.5 text-xs font-medium text-[#6F2D5C]">
                  {row.plan_name}
                </span>
              ) : null}
            </div>
            <p className="text-sm text-black/60">
              {new Date(row.created_at).toLocaleDateString("pt-BR")} ·{" "}
              {row.user_count} usuário(s) · {row.modules_enabled}/{row.modules_total} módulos
            </p>
            <div className="mt-3">
              {isPendingSection ? (
                <button
                  type="button"
                  onClick={() => onApprove(row)}
                  className="inline-flex min-h-11 items-center rounded-md bg-orange-600 px-4 py-2.5 text-sm font-medium text-white"
                >
                  Aprovar
                </button>
              ) : (
                <Link
                  href={`/admin/empresas/${row.id}`}
                  className="inline-flex min-h-11 items-center rounded-md bg-[#6F2D5C] px-4 py-2.5 text-sm text-white"
                >
                  Gerenciar
                </Link>
              )}
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
```

- [ ] **Step 2: Commit**

```bash
git add features/admin/components/salon-table.tsx
git commit -m "feat(admin): split salon table into pending/active sections with approve modal"
```

---

## Task 10: Passar `plans` para `SalonTable` na página admin

**Files:**
- Modify: `app/admin/empresas/page.tsx`

`SalonTable` agora requer `plans`. A página precisa buscá-los e passá-los.

- [ ] **Step 1: Atualizar `app/admin/empresas/page.tsx`**

```tsx
// app/admin/empresas/page.tsx
import Link from "next/link";
import { listSalonsForAdmin } from "@/features/admin/server/list-salons";
import { listPlansForAdmin } from "@/features/admin/server/list-plans";
import { SalonTable } from "@/features/admin/components/salon-table";

export const dynamic = "force-dynamic";

export default async function AdminEmpresasPage() {
  const [rows, plans] = await Promise.all([
    listSalonsForAdmin(),
    listPlansForAdmin(),
  ]);

  return (
    <section>
      <header className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-[#6F2D5C]">Empresas</h1>
          <span className="text-sm text-black/60">{rows.length} cadastrada(s)</span>
        </div>
        <Link
          href="/admin/empresas/nova"
          className="inline-flex min-h-11 items-center rounded-md bg-[#6F2D5C] px-4 py-3 text-sm font-medium text-white hover:bg-[#5a2449]"
        >
          + Nova empresa
        </Link>
      </header>
      <SalonTable rows={rows} plans={plans.map((p) => ({ id: p.id, name: p.name }))} />
    </section>
  );
}
```

- [ ] **Step 2: Verificar build sem erros TypeScript**

```bash
cd "/Users/giorgioderico/Projetos/Saas Beleza/lumy" && pnpm tsc --noEmit 2>&1 | head -30
```

Esperado: sem erros relacionados aos arquivos modificados.

- [ ] **Step 3: Testar manualmente no browser**

1. Acessar `/admin/empresas` — confirmar que não quebrou
2. Registrar conta nova → aterrissa em `/aguardando-aprovacao`
3. No painel admin, salão aparece na seção "Aguardando aprovação" com badge laranja
4. Clicar "Aprovar" → modal abre com select de plano
5. Selecionar plano → "Confirmar aprovação" → modal fecha, salão some da seção pendente e aparece em "Ativas"
6. Fazer login com a conta aprovada → acessa `/dashboard` normalmente

- [ ] **Step 4: Commit final**

```bash
git add "app/admin/empresas/page.tsx"
git commit -m "feat(admin): wire plans to SalonTable for approval flow"
```

---

## Checklist de cobertura do spec

- [x] `salons.status` migration — Task 1
- [x] `register.ts` redirect → `/aguardando-aprovacao` — Task 2
- [x] Gate no dashboard layout — Task 3
- [x] Página `/aguardando-aprovacao` com guard active→dashboard — Task 4
- [x] `AdminSalonRow.status` + `listSalonsForAdmin` — Task 5
- [x] Resend install + `sendApprovalEmail` — Task 6
- [x] `approveSalon` action (UPDATE + e-mail não-bloqueante) — Task 7
- [x] `ApproveSalonModal` com select de plano obrigatório — Task 8
- [x] `SalonTable` com seções pending/active — Task 9
- [x] Página admin passa `plans` ao `SalonTable` — Task 10
