# RLS Audit Findings — T-00.4

**Data**: 2026-04-29
**Branch**: `050-mobile-pwa-funcionarias`
**Auditor**: planejamento mobile

Resultado da auditoria das migrações Supabase para validar premissas do plano mobile.

---

## ✅ Existe / OK

| Item | Onde | Observação |
|---|---|---|
| `employees.user_id` (FK para `auth.users`) | mig 022 | UNIQUE index em mig 026. **Coluna existe** |
| `profiles.user_id`, `salon_id`, `role`, `is_active` | mig 001 | Todos presentes |
| RLS por `salon_id` em `cashier_tickets` | mig 049 | SELECT/INSERT/UPDATE — segurança via `profiles.salon_id = ct.salon_id AND profiles.user_id = auth.uid()` |
| RLS por `salon_id` em `cashier_ticket_items` | mig 049 | Mesmo padrão, joinando via ticket |
| `/mobile/*` já reservado em middleware | `lib/supabase/middleware.ts:35` | Prefix protegido — usar `/mobile` em vez de `/m` |

## ⚠️ Achados que mudam o plano

### 1. Role correto é `professional`, **não** `colaboradora`

Os roles do sistema são fixos em `profiles.role CHECK (role IN ('admin', 'professional', 'receptionist'))` (mig 001). O middleware já redireciona `professional` → `/agenda`.

**Impacto**:
- Toda menção a `colaboradora` em spec/research/plan/tasks foi substituída por `professional`
- O middleware precisará ser ajustado para que `professional` acessando `/mobile/*` **não seja redirecionado** para `/agenda` desktop

### 2. Tabelas `appointments` e `employees` têm RLS habilitada **mas sem policies**

Migrações 006/022/026/027 dão `ENABLE ROW LEVEL SECURITY` mas **nenhuma migração cria policies** para esses tabelas. Resultado: queries diretas via JWT de usuário retornam vazio.

O sistema funciona hoje porque **as rotas API usam service role** (bypass RLS). Comentário explícito na mig 049: *"As rotas da aplicação usam service_role (bypass RLS)"*.

**Impacto no plano**:
- ❌ Não vamos consultar `appointments`/`employees` diretamente do RSC com JWT do usuário (não funciona)
- ✅ Endpoints `/api/mobile/*` usarão **service role** + validação manual de identidade em código (resolver `auth.uid()` → `profiles.salon_id` → filtrar)
- ✅ Mesmo padrão dos endpoints existentes — **mantém consistência**

### 3. "Comandas" no DB = `cashier_tickets`

A entidade chamada de "comanda" na UI corresponde à tabela `cashier_tickets` no DB (mig 048 contém a função `get_comandas_board`). Já confirmamos via grep.

**Impacto**: ajustar nomenclatura nos contratos de endpoint para usar `cashier_tickets` no nível DB, mantendo "comanda" no nível UI/API. Sem mudança estrutural.

### 4. Não há migração que vincule `cashier_ticket_items` a um `employee_id`

Verificar se a tabela `cashier_ticket_items` tem coluna `employee_id` (profissional que executou o serviço daquele item). Se não tiver, "Meus Ganhos" precisa derivar de outra tabela:

- **Hipótese A**: `employee_commissions` (mig 033) já tem todos os dados — é a fonte primária
- **Hipótese B**: Item da comanda guarda `employee_id` em outra coluna ainda não inspecionada

→ Resolver no início da T-08.1 (endpoint de ganhos). **Não bloqueia Bloco 1**.

## 🟢 Premissas confirmadas

- Funcionária consegue ler todas as comandas do salão (D-14) — RLS por `salon_id` permite, e endpoints existentes via service role já fazem isso.
- Não há policy que filtre `cashier_tickets` por `employee_id` — não precisa criar nada.
- Pattern arquitetural: **rotas usam service role + filtragem em código** — mobile seguirá o mesmo.

## 📋 Ações decorrentes

1. **Substituir `colaboradora` por `professional`** em todo o pacote 050 *(será aplicado a seguir)*
2. **Usar prefixo `/mobile`** (não `/m`) — já reservado no middleware *(idem)*
3. **Estratégia de auth nos endpoints `/api/mobile/*`**: service role + helper que resolve `auth.uid()` → `profiles.salon_id` + `employees.id` → filtro manual
4. **T-00.5** (`employees.user_id` populado): SQL abaixo deve ser executado no Supabase produção/staging

```sql
-- T-00.5: verificar lacunas em employees.user_id
-- Funcionárias do salão piloto sem vínculo com auth.users:
SELECT e.id, e.name, e.email, e.salon_id
FROM public.employees e
LEFT JOIN public.profiles p
       ON p.user_id = e.user_id
WHERE e.deleted_at IS NULL
  AND e.user_id IS NULL
  AND e.salon_id = '<SALON_PILOTO_UUID>';

-- Total geral (todos salões):
SELECT salon_id, count(*) FILTER (WHERE user_id IS NULL) AS sem_vinculo,
       count(*) AS total
FROM public.employees
WHERE deleted_at IS NULL
GROUP BY salon_id;
```

Funcionárias retornadas precisam ter `user_id` preenchido (fluxo: criar conta no admin → editar funcionária → vincular). Sem isso, ela não terá agenda própria nem ganhos no app mobile.

## Status final

| Sub-item | Status |
|---|---|
| Auditar policies existentes | ✅ Concluído |
| Documentar gaps | ✅ Acima |
| Migração nova de RLS necessária? | ❌ **Não** — pattern do projeto é service role |
| Documentar SQL de verificação T-00.5 | ✅ Acima |
| Atualizar docs do pacote 050 | 🟡 Em execução nas próximas edições |
