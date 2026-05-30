# Aprovação de Cadastros — Design Spec

**Data:** 2026-05-30  
**Status:** Aprovado

---

## Contexto

O Lumy está em fase beta. Novos cadastros não devem ter acesso imediato ao sistema — precisam ser aprovados manualmente por um administrador de plataforma, que também atribui o plano no momento da aprovação.

---

## Objetivo

1. Bloquear acesso ao dashboard para salões recém-cadastrados até aprovação.
2. Exibir tela "Aguardando aprovação" para esses usuários.
3. Permitir que o admin de plataforma aprove cadastros e atribua plano em `/admin/empresas`.

---

## Mudanças de Banco de Dados

### Nova coluna `salons.status`

```sql
ALTER TABLE salons
  ADD COLUMN status TEXT NOT NULL DEFAULT 'pending'
  CHECK (status IN ('pending', 'active'));

-- Migrar salões existentes para ativo
UPDATE salons SET status = 'active';
```

- Novos cadastros entram com `status = 'pending'` automaticamente (DEFAULT).
- A RPC `register_salon_admin` não precisa de alteração.

---

## Fluxo de Registro

**Arquivo:** `features/auth/actions/register.ts`

- Após RPC bem-sucedida: `redirect('/aguardando-aprovacao')` (era `/dashboard`).

---

## Gate no Dashboard Layout

**Arquivo:** `app/(dashboard)/layout.tsx`

Após buscar o `profile` do usuário, buscar também `salon.status`:

```ts
const { data: salon } = await supabase
  .from("salons")
  .select("status")
  .eq("id", profile.salon_id)
  .maybeSingle();

if (salon?.status === 'pending') {
  redirect('/aguardando-aprovacao');
}
```

Protege o dashboard mesmo se usuário tentar acessar diretamente por URL após login.

---

## Página `/aguardando-aprovacao`

**Arquivo:** `app/(auth)/aguardando-aprovacao/page.tsx`

- Fora do grupo `(dashboard)` — sem sidebar ou shell.
- Server component: busca usuário autenticado e `salon.status`.
  - Se não autenticado → `redirect('/login')`.
  - Se `salon.status === 'active'` → `redirect('/dashboard')` (caso já aprovado).
- Exibe:
  - Ícone de relógio/espera
  - Título: "Cadastro enviado com sucesso!"
  - Subtítulo: "Sua conta está aguardando aprovação. Você receberá acesso assim que nossa equipe liberar."
  - Nome do salão e e-mail do usuário (informativo)
  - Botão de logout

---

## Painel Admin — `/admin/empresas`

### `AdminSalonRow` (tipo)

Adicionar campo `status: 'pending' | 'active'`.

### `listSalonsForAdmin`

Incluir `status` na query de `salons`.

### `SalonTable` (componente)

- Renderiza duas seções:
  1. **"Aguardando aprovação"** — salões com `status = 'pending'`, no topo, com badge laranja "Pendente".
  2. **"Ativas"** — salões com `status = 'active'`.
- Linha pendente: botão **"Aprovar"** (em vez de "Gerenciar").
- Botão "Aprovar" abre um modal inline (`ApproveSalonModal`) com:
  - Nome do salão (só leitura)
  - `<select>` para escolha de plano (lista de planos do DB)
  - Botão "Confirmar aprovação"

### Server action `approve-salon.ts`

```ts
// features/admin/actions/approve-salon.ts
async function approveSalon(salonId: string, planId: string): Promise<void>
```

- Verifica `isPlatformAdmin()`.
- `UPDATE salons SET status = 'active', plan_id = $planId WHERE id = $salonId AND status = 'pending'`.
- Busca e-mail do admin do salão (via `profiles` + `auth.users`).
- Dispara e-mail de aprovação via Resend.
- Revalida cache da página `/admin/empresas`.

### `ApproveSalonModal` (componente cliente)

- Props: `salonId`, `salonName`, `plans: { id, name }[]`
- Estado local: `selectedPlanId`, `isLoading`, `error`
- Submit chama `approveSalon(salonId, selectedPlanId)`
- Plano obrigatório — desabilita "Confirmar" se nenhum selecionado

---

## Email de Aprovação

**Lib:** `resend` (npm package)  
**Env var:** `RESEND_API_KEY`

Disparado dentro de `approve-salon.ts` após UPDATE bem-sucedido:

- **Destinatário:** e-mail do `auth.users` do perfil `admin` do salão aprovado
- **Remetente:** `noreply@lumy.com.br` (ou domínio configurado no Resend)
- **Assunto:** "Sua conta no Lumy foi aprovada! 🎉"
- **Corpo (HTML simples):**
  - Logo Lumy
  - "Olá, {nome}! Seu salão **{nome_salao}** foi aprovado e já está ativo."
  - Botão CTA: "Acessar o Lumy" → `https://app.lumy.com.br/dashboard`
  - Rodapé: "Qualquer dúvida, entre em contato."

**Falha de e-mail não bloqueia aprovação** — log de erro, mas a action retorna sucesso normalmente.

---

## Fluxo Completo

```
Usuário cadastra → salon.status = 'pending' → redirect /aguardando-aprovacao
Usuário faz login → dashboard layout detecta pending → redirect /aguardando-aprovacao
Admin acessa /admin/empresas → vê seção "Aguardando aprovação"
Admin clica "Aprovar" → seleciona plano → confirma
approveSalon() → status = 'active', plan_id = <plano> + email disparado
Usuário recebe e-mail → acessa /dashboard normalmente
```

---

## Arquivos Afetados / Criados

| Arquivo | Ação |
|---|---|
| `supabase/migrations/...add_salon_status.sql` | CRIAR |
| `features/auth/actions/register.ts` | EDITAR — redirect |
| `app/(dashboard)/layout.tsx` | EDITAR — gate pending |
| `app/(auth)/aguardando-aprovacao/page.tsx` | CRIAR |
| `features/admin/types.ts` | EDITAR — `status` em `AdminSalonRow` |
| `features/admin/server/list-salons.ts` | EDITAR — inclui `status` |
| `features/admin/actions/approve-salon.ts` | CRIAR |
| `features/admin/components/salon-table.tsx` | EDITAR — seções + botão Aprovar |
| `features/admin/components/approve-salon-modal.tsx` | CRIAR |
| `features/admin/lib/send-approval-email.ts` | CRIAR |
| `RESEND_API_KEY` em `.env.local` | CONFIGURAR |

---

## O que NÃO está no escopo

- Notificação por e-mail ao admin quando chega novo cadastro (fase futura)
- Fluxo de rejeição de cadastro (fase futura)
- Criação automática de plano no registro (atribuição sempre manual pelo admin)
- Template HTML elaborado de e-mail (usar HTML simples inline por ora)
