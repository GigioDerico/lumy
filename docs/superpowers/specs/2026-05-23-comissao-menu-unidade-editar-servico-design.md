# Design — Comissão no Colaborador, Reorganização de Menu, Ocultar Unidade, Editar Serviço

**Data:** 2026-05-23
**Status:** Aprovado
**Escopo:** 4 mudanças independentes no dashboard Lumy

---

## 1. Modelo de Comissão (Colaborador + Plus no Serviço)

### Objetivo

Inverter modelo atual: comissão base (percentual padrão) sai do serviço e vai para o
colaborador. Serviço mantém "plus" opcional que admin pode adicionar.

Nova fórmula:
```
comissão = preço × (comissão_base_colaborador% + plus_serviço%) / 100
```

### 1.1 Banco de Dados

**Nova migration:**

```sql
-- Adiciona comissão padrão no colaborador
ALTER TABLE public.employees
  ADD COLUMN commission_rate numeric(5,2) NOT NULL DEFAULT 0
  CHECK (commission_rate >= 0 AND commission_rate <= 100);

-- Renomeia campo no serviço
ALTER TABLE public.services RENAME COLUMN commission_rate TO commission_plus;
ALTER TABLE public.services
  ADD CONSTRAINT services_commission_plus_check
  CHECK (commission_plus >= 0 AND commission_plus <= 100);

-- Atualiza close_cashier_ticket: adicionar JOIN com employees e usar:
--   ROUND((price * (e.commission_rate + COALESCE(s.commission_plus, 0)) / 100.0))
--   JOIN employees e ON e.id = COALESCE(cti.executor_employee_id, cti.employee_id)

-- Atualiza register_cashier_payment: mesma fórmula

-- Atualiza get_services_list: renomear coluna no SELECT
```

### 1.2 Backend / API

| Arquivo | Mudança |
|---------|---------|
| `features/catalog/services/types.ts:8` | `commission_rate` → `commission_plus` |
| `features/services/types.ts:33,59,70,78,86` | `commission_rate` → `commission_plus` |
| `app/api/services/route.ts` | Schema + insert + select |
| `app/api/services/[id]/route.ts` | Schema + update + select |
| `features/employees/types.ts` (`Employee`, `CreateEmployeePayload`, `CreatedEmployee`, `UpdateEmployeePayload`, `UpdatedEmployee`, `EmployeeDetail`) | Adicionar `commission_rate` |
| `app/api/employees/route.ts:18-30` | Schema POST + insert + GET response |
| `app/api/employees/[id]/route.ts:15-35` | Schema PUT + update + GET response |

### 1.3 UI — Formulário de Colaborador

**`features/employees/components/new-employee-dialog.tsx`:**
- Schema: `commission_rate: z.coerce.number().min(0).max(100)`
- Label: "Comissão padrão (%)"
- Placeholder: "0"
- Input numérico step 0.01, suffix "%"

**`features/employees/components/edit-employee-dialog.tsx`:**
- Mesmo campo

**`features/employees/components/employee-details-content.tsx`:**
- View: card "Comissão" exibindo `X%`
- Edit: input numérico 0–100

### 1.4 UI — Formulário de Serviço

**`features/catalog/services/components/services-page.tsx` (`NewServiceModal`):**
- Campo `commission_plus`
- Label: "Plus de comissão (%)"
- Helper: "Percentual extra somado à comissão base do colaborador"

**`features/services/components/services-management.tsx`:**
- Mesma alteração

---

## 2. Reorganização do Menu

**`components/lumy/dashboard-shell.tsx`:**
- Remover `Caixa` do array `navItems` (Operação)
- Adicionar `Caixa` ao array `financeNavItems` (Financeiro), posição após Vendas

Nova ordem Financeiro:
Vendas → Caixa → Pagamento → Pagamentos → Fluxo de Caixa → Despesas → Vales

---

## 3. Ocultar Seletor de Unidade

**`components/lumy/dashboard-shell.tsx` (linhas 243-249):**
- Remover `<button>Trocar unidade</button>` do header

Botão placeholder sem funcionalidade. Sem dependências.

---

## 4. Editar Serviço via Menu de Contexto

**`features/catalog/services/components/services-page.tsx`:**
- Passar prop `onEdit` ao `ActionMenu` em `ServiceCard` (linha 32) e `ServiceListItem` (linha 67)
- Criar modal de edição com campos: nome, descrição, preço, duração, plus de comissão, categoria, ativo
- Wire up `useUpdateService` (já existe)

`ActionMenu` já renderiza botão "Editar" quando `onEdit` presente.

---

## 5. Ordem de Implementação

### Grupo A (paralelo — sem dependências)
- A1: Menu (mover Caixa)
- A2: Ocultar unidade
- A3: Editar serviço

### Grupo B (sequencial)
- B1: Migration (DB)
- B2: Backend (tipos + API)
- B3: UI (formulários colaborador + serviço)

---

## 6. Responsividade (Gate Obrigatório)

Todas alterações de UI devem passar:
- Mobile 320px, tablet 768px, desktop 1024px+
- Touch target ≥ 44x44px
- Sem overflow horizontal
- Forms adaptados mobile (stack vertical)
