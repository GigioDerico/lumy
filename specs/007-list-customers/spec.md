# Feature Specification: Listar Clientes

**Feature Branch**: `007-list-customers`  
**Created**: 2026-04-21  
**Status**: Draft  
**Input**: GET /api/customers — listagem paginada de clientes com busca e métricas de relacionamento

## User Scenarios & Testing *(mandatory)*

### User Story 1 — Listar e Buscar Clientes (Priority: P1)

A recepcionista ou admin precisa visualizar a lista de clientes do salão com paginação. Pode buscar por nome, e-mail ou telefone para localizar rapidamente um cliente específico.

**Why this priority**: Funcionalidade core do módulo CRM — sem ela, nenhuma outra ação sobre clientes é possível na interface.

**Independent Test**: `GET /api/customers?page=1&limit=20` retorna `{ page, limit, total, pages, customers[] }` com campos completos; `GET /api/customers?search=Heloisa` retorna apenas clientes cujo nome, e-mail ou telefone contenham o termo.

**Acceptance Scenarios**:

1. **Given** usuário autenticado como admin ou staff, **When** faz GET /api/customers, **Then** recebe lista paginada com `page=1`, `limit=20`, `total`, `pages` e array `customers`
2. **Given** usuário autenticado, **When** faz GET /api/customers?search=Heloisa, **Then** recebe apenas clientes cujo nome, e-mail ou telefone contém "Heloisa" (busca case-insensitive)
3. **Given** usuário autenticado, **When** faz GET /api/customers?page=2&limit=10, **Then** recebe a segunda página com no máximo 10 clientes
4. **Given** usuário autenticado, **When** faz GET /api/customers?limit=200, **Then** recebe erro 400 (limite máximo é 100)
5. **Given** usuário não autenticado, **When** faz GET /api/customers, **Then** recebe 401
6. **Given** usuário autenticado como role não autorizado, **When** faz GET /api/customers, **Then** recebe 403

---

### Edge Cases

- O que acontece quando não há clientes cadastrados? → Retorna `{ total: 0, pages: 0, customers: [] }`
- O que acontece quando `page` excede o número de páginas? → Retorna array `customers` vazio
- O que acontece quando `search` não encontra nenhum cliente? → Retorna `{ total: 0, customers: [] }`
- Como tratar cliente sem `email`? → Campo retornado como `null`
- Como tratar `preferences` nulo? → Retornado como `null`
- Como tratar `last_appointment` quando cliente nunca foi atendido? → Retornado como `null`
- Limite `limit=0` → erro 400

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: O sistema DEVE retornar a lista de clientes do salão autenticado com paginação (`page`, `limit`, `total`, `pages`)
- **FR-002**: O sistema DEVE suportar busca por nome, e-mail ou telefone via parâmetro `search` (case-insensitive, busca parcial)
- **FR-003**: O sistema DEVE aceitar `page` (padrão: 1) e `limit` (padrão: 20, máximo: 100) como parâmetros de paginação
- **FR-004**: O sistema DEVE retornar 400 quando `limit` exceder 100 ou for menor que 1
- **FR-005**: O sistema DEVE retornar para cada cliente: `id`, `name`, `email`, `phone`, `preferences`, `created_at`, `total_appointments`, `total_spent` (em reais), `last_appointment`
- **FR-006**: O sistema DEVE calcular `total_appointments` como o total de agendamentos não deletados do cliente
- **FR-007**: O sistema DEVE calcular `last_appointment` como a data/hora do último agendamento com status "Finalizado"
- **FR-008**: O sistema DEVE calcular `total_spent` como a soma dos valores das comandas pagas do cliente (em reais)
- **FR-009**: O sistema DEVE retornar apenas clientes do salão do usuário autenticado (isolamento multi-tenant)
- **FR-010**: O sistema DEVE retornar 401 para requisições sem autenticação válida
- **FR-011**: O sistema DEVE retornar 403 para usuários com roles não autorizados
- **FR-012**: O sistema DEVE ordenar os clientes por `created_at` decrescente (mais recentes primeiro)
- **FR-013**: O sistema DEVE excluir clientes com `deleted_at` preenchido (soft delete)

### Key Entities

- **Customer**: cliente do salão; atributos: `id`, `name`, `email`, `phone`, `preferences` (JSONB: `favorite_services[]`, `notes`), `salon_id`, `created_at`, `deleted_at`
- **Appointment**: agendamento vinculado ao cliente; utilizado para `total_appointments` e `last_appointment`
- **CashierTicket**: comanda paga vinculada ao cliente; utilizada para `total_spent`

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A lista de clientes é retornada em menos de 1 segundo para salões com até 500 clientes
- **SC-002**: A busca por nome, e-mail ou telefone retorna resultados corretos em 100% dos casos
- **SC-003**: A paginação garante que nenhum cliente aparece duplicado entre páginas
- **SC-004**: Clientes de outros salões nunca aparecem na resposta (isolamento multi-tenant verificável)
- **SC-005**: Os campos `total_appointments`, `total_spent` e `last_appointment` refletem dados reais do banco em 100% das consultas

## Clarifications

### Session 2026-04-21

- Q: A página `/clientes` já existe no projeto ou precisa ser criada do zero? → A: Página não existe — criar `app/(dashboard)/clientes/page.tsx` do zero com header, search debounced e paginação completa.

## Assumptions

- O campo `preferences` é armazenado como JSONB e pode ser `null` para clientes sem preferências cadastradas
- `total_spent` é calculado apenas sobre comandas com `is_paid = true`; comandas abertas não são contabilizadas
- `total_spent` é retornado em reais (valor inteiro em centavos no banco dividido por 100)
- Roles autorizados: `admin` e `receptionist` (staff da spec original = receptionist no sistema)
- A tabela `customers` já existe (criada na migration 006 do feature de agendamentos)
- A página `/clientes` não existe — deve ser criada do zero como Server Component com `<CustomersList />` (Client Component com search debounced e paginação)
- A busca sem parâmetro `search` retorna todos os clientes (sem filtro de texto)
- Clientes sem agendamentos finalizados têm `last_appointment: null`
- Clientes sem comandas pagas têm `total_spent: 0`
