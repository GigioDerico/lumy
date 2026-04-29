# Feature Specification: Criar Cliente

**Feature Branch**: `008-create-customer`  
**Created**: 2026-04-21  
**Status**: Draft  
**Input**: POST /api/customers — cadastro de novo cliente com validação de unicidade de e-mail

## User Scenarios & Testing *(mandatory)*

### User Story 1 — Cadastrar Novo Cliente (Priority: P1)

A recepcionista ou admin precisa cadastrar um novo cliente no salão, informando nome (obrigatório), e-mail, telefone e preferências opcionais. O sistema valida os dados, garante que o e-mail não está duplicado e retorna o cliente criado.

**Why this priority**: Sem cadastro de clientes não há como vincular agendamentos ou comandas a pessoas reais — é a operação de escrita fundamental do CRM.

**Independent Test**: `POST /api/customers` com body `{ "name": "Carol Souza", "email": "carol@email.com" }` retorna 201 com o objeto cliente incluindo `id` e `created_at`.

**Acceptance Scenarios**:

1. **Given** usuário autenticado como admin ou receptionist, **When** envia POST com `name` válido e `email` único, **Then** recebe 201 com objeto cliente completo (`id`, `name`, `email`, `phone`, `preferences`, `created_at`)
2. **Given** usuário autenticado, **When** envia POST com `name` menor que 3 caracteres, **Then** recebe 400 com código `validation_error`
3. **Given** usuário autenticado, **When** envia POST com `name` maior que 255 caracteres, **Then** recebe 400 com código `validation_error`
4. **Given** usuário autenticado, **When** envia POST sem campo `name`, **Then** recebe 400 com código `validation_error`
5. **Given** usuário autenticado, **When** envia POST com `email` inválido (ex: "nao-e-email"), **Then** recebe 400 com código `validation_error`
6. **Given** usuário autenticado, **When** envia POST com `email` já cadastrado no mesmo salão, **Then** recebe 409 com código `duplicate_email`
7. **Given** usuário não autenticado, **When** envia POST /api/customers, **Then** recebe 401
8. **Given** usuário autenticado com role não autorizado, **When** envia POST, **Then** recebe 403
9. **Given** usuário autenticado, **When** envia POST sem `email` e sem `phone`, **Then** recebe 201 (ambos são opcionais)
10. **Given** usuário autenticado, **When** envia POST com `phone` em formato brasileiro válido, **Then** recebe 201

---

### Edge Cases

- `email` omitido: cliente criado sem e-mail (null)
- `phone` omitido: cliente criado sem telefone (null)
- `preferences` omitido: cliente criado com `preferences: null`
- `email` do mesmo cliente já existe em outro salão: 201 (unicidade é por salão, não global)
- `name` com espaços extras nas bordas: deve ser normalizado (trim)
- Body vazio `{}`: 400 por ausência do campo obrigatório `name`
- Body com campos extras desconhecidos: ignorados silenciosamente

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: O sistema DEVE criar um novo cliente vinculado ao salão do usuário autenticado
- **FR-002**: O campo `name` é obrigatório, deve ter entre 3 e 255 caracteres; espaços extras nas bordas devem ser removidos
- **FR-003**: O campo `email`, quando enviado, deve ser um endereço de e-mail válido
- **FR-004**: O campo `email` deve ser único dentro do mesmo salão (não globalmente); duplicata retorna 409
- **FR-005**: Os campos `phone` e `preferences` são opcionais
- **FR-006**: Quando enviado, `phone` deve seguir o formato de telefone brasileiro (8 ou 9 dígitos com DDD)
- **FR-007**: O sistema DEVE retornar 201 com o objeto cliente criado: `id`, `name`, `email`, `phone`, `preferences`, `created_at`
- **FR-008**: O sistema DEVE retornar 400 com código `validation_error` para campos inválidos
- **FR-009**: O sistema DEVE retornar 409 com código `duplicate_email` para e-mail duplicado no mesmo salão
- **FR-010**: O sistema DEVE retornar 401 para requisições sem autenticação válida
- **FR-011**: O sistema DEVE retornar 403 para usuários com roles não autorizados
- **FR-012**: Campos extras não reconhecidos no body devem ser ignorados (sem erro)

### Key Entities

- **Customer**: cliente criado; atributos: `id` (uuid), `salon_id` (uuid, do perfil autenticado), `name` (text), `email` (text, nullable), `phone` (text, nullable), `preferences` (JSONB, nullable), `created_at` (timestamptz)
- **CustomerPreferences**: estrutura JSONB opcional; `favorite_services?: number[]`, `notes?: string`

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Um cliente é criado em menos de 1 segundo em condições normais
- **SC-002**: 100% das tentativas com e-mail duplicado no mesmo salão retornam 409 (sem criar registro duplicado)
- **SC-003**: 100% dos campos inválidos retornam 400 com código de erro identificável
- **SC-004**: Clientes criados por um salão nunca aparecem na base de dados de outro salão (isolamento multi-tenant)
- **SC-005**: A criação com apenas `name` (sem email, phone, preferences) funciona em 100% dos casos

## Assumptions

- Roles autorizados: `admin` e `receptionist` (staff da spec original = receptionist no sistema)
- A unicidade do e-mail é verificada por salão, não globalmente — o mesmo e-mail pode existir em salões diferentes
- O campo `phone` não exige formatação específica na persistência, apenas validação no input
- O `id` retornado é uuid (não integer como sugere o exemplo da spec original — padrão do projeto é uuid)
- A tabela `customers` já existe com colunas `email` e `preferences` (adicionadas na migration 011)
- `preferences.favorite_services` são IDs numéricos de serviços; não há validação de existência dos IDs no cadastro
- Sem paginação, sem busca — este endpoint é apenas criação (POST)
