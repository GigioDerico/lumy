# Research: Deletar Cliente

**Branch**: `011-delete-customer` | **Date**: 2026-04-21

## Decisões Técnicas

---

### 1. Handler DELETE no mesmo arquivo do GET e PUT

**Decision**: Adicionar `export async function DELETE()` em `app/api/customers/[id]/route.ts` — mesmo arquivo que já contém GET e PUT (features #12 e #11).

**Rationale**: Next.js App Router suporta todos os verbos HTTP no mesmo `route.ts` de um segmento dinâmico. Manter GET, PUT e DELETE no mesmo arquivo é o padrão correto e evita proliferação de arquivos.

**Alternatives considered**:
- Arquivo separado: impossível — um segmento de rota só pode ter um `route.ts`

---

### 2. Soft Delete via UPDATE

**Decision**: `UPDATE customers SET deleted_at = now() WHERE id = :id AND salon_id = :salonId AND deleted_at IS NULL` usando `adminClient.from('customers').update({ deleted_at: new Date().toISOString() }).eq(...).is('deleted_at', null)`.

**Rationale**: Padrão do projeto — todas as tabelas transacionais usam `deleted_at` para soft delete. Preserva integridade referencial com agendamentos e comandas. A condição `deleted_at IS NULL` na query garante idempotência: cliente já deletado não é encontrado → 404, sem duplo delete.

**Alternatives considered**:
- DELETE físico: destrói histórico financeiro e de agendamentos — inaceitável
- RPC para o soft delete: overkill para um UPDATE simples com uma condição

---

### 3. Role Exclusivo: `admin`

**Decision**: `ALLOWED_ROLES = ["admin"]` — sem receptionist.

**Rationale**: A spec define explicitamente que apenas admins podem deletar clientes. O handler verificará `profile.role === 'admin'` e retornará 403 para qualquer outro role, incluindo receptionist.

**Alternatives considered**:
- Incluir receptionist: contraria a especificação explícita do input original

---

### 4. Response 200 com Mensagem

**Decision**: Retornar `200 { "message": "Cliente deletado com sucesso" }` em vez de `204 No Content`.

**Rationale**: A spec define explicitamente o corpo da resposta. 200 com mensagem é mais informativo para o cliente da API e facilita o tratamento no frontend.

**Alternatives considered**:
- 204 No Content: padrão REST para delete sem corpo, mas a spec define 200 com body

---

### 5. Hook `useDeleteCustomer` + Dialog de Confirmação

**Decision**: `useMutation` com `fetch('DELETE', /api/customers/${id})`. A UI usa um Dialog de confirmação (AlertDialog do shadcn/ui) antes de executar. Após sucesso, invalida `['customers']` e redireciona para `/clientes` via `router.push`.

**Rationale**: Padrão do projeto para mutações. AlertDialog (Radix AlertDialog) para confirmação destrutiva é o componente correto do design system Lumy — diferente do Dialog regular, o AlertDialog não pode ser fechado acidentalmente.

**Alternatives considered**:
- Confirm nativo do browser: não segue o design system
- Inline button sem confirmação: perigoso para operação destrutiva

---

### 6. AlertDialog: componente novo necessário

**Decision**: Criar `components/ui/alert-dialog.tsx` a partir do `radix-ui` (pacote unificado já instalado), seguindo o mesmo padrão de `components/ui/dialog.tsx`.

**Rationale**: `radix-ui` v1.4.3 (unified package) está instalado e provê `AlertDialog`. O projeto usa shadcn/ui editado no repositório. Criar manualmente evita usar o CLI shadcn (que sobrescreveria customizações — constitution §III).

**Alternatives considered**:
- Reutilizar Dialog regular com botões de confirmação: AlertDialog é semanticamente mais correto (bloqueia dismissal acidental com Escape/click-fora)
- `window.confirm()`: não segue design system
