# Feature Specification: Listar Serviços do Dia

**Feature Branch**: `034-staff-services-today`  
**Created**: 2026-04-23  
**Status**: Draft  
**Input**: User description: "Listar Serviços do Dia — GET /api/staff/:id/services-today"

## User Scenarios & Testing *(mandatory)*

### User Story 1 — Consultar os próprios serviços do dia (Priority: P1)

Um profissional autenticado acessa a tela mobile e visualiza todos os serviços que lançou durante o dia corrente, incluindo o nome do serviço, o cliente atendido, o valor cobrado e o total acumulado. O resumo do dia permite que o profissional acompanhe sua produção sem precisar de acesso ao caixa ou ao dashboard administrativo.

**Why this priority**: É o fluxo principal desta feature — sem ele o profissional não tem visibilidade da sua produção diária, o que é a razão de existência da tela.

**Independent Test**: Chamar o endpoint com o `id` de um profissional que lançou serviços no dia e verificar que a lista retornada bate com os lançamentos feitos, com `total_value` correto.

**Acceptance Scenarios**:

1. **Given** um profissional com serviços lançados hoje, **When** consulta seus serviços do dia, **Then** recebe lista com todos os serviços do dia corrente, `total_services` e `total_value` corretos.
2. **Given** um profissional sem serviços lançados hoje, **When** consulta seus serviços do dia, **Then** recebe lista vazia com `total_services: 0` e `total_value: 0.00`.
3. **Given** uma requisição sem autenticação, **When** consulta, **Then** recebe 401 `unauthorized`.
4. **Given** um profissional solicitando dados de outro funcionário fora do seu salão, **When** consulta, **Then** recebe 404 `not_found`.

---

### User Story 2 — Admin/Recepcionista consulta serviços do dia de um funcionário (Priority: P2)

Um administrador ou recepcionista pode consultar o resumo diário de qualquer funcionário do salão usando o `id` público do funcionário. Isso permite supervisão sem necessidade de logar como o profissional.

**Why this priority**: Complementa o fluxo principal permitindo supervisão. Depende da US1 estar funcional.

**Independent Test**: Chamar o endpoint com um `id` de funcionário (não o usuário autenticado) e verificar que admin recebe os dados do funcionário correto.

**Acceptance Scenarios**:

1. **Given** um admin autenticado, **When** consulta o `id` de qualquer funcionário do salão, **Then** recebe os serviços do dia desse funcionário.
2. **Given** um admin autenticado, **When** consulta um `id` de funcionário de outro salão, **Then** recebe 404 `not_found`.
3. **Given** um profissional (não admin), **When** tenta consultar o `id` de outro profissional, **Then** recebe 403 `forbidden`.

---

### Edge Cases

- O que acontece se `id` não for um inteiro válido? Retorna 400 `validation_error`.
- O que acontece se o funcionário não tiver nenhum lançamento hoje? Retorna 200 com `services: []`, `total_services: 0`, `total_value: 0.00`.
- Qual fuso horário define "hoje"? America/Sao_Paulo (UTC-3) — mesmo padrão usado nos demais endpoints do salão.
- O que acontece com itens de comanda excluídos (`deleted_at IS NOT NULL`)? São ignorados — não aparecem na lista.
- O que acontece se o `price` de um item for `null`? É tratado como 0 para o cálculo de `total_value`.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: O sistema DEVE retornar todos os itens de serviço lançados pelo funcionário identificado por `id` durante o dia corrente no fuso horário do salão (America/Sao_Paulo).
- **FR-002**: Cada item da lista DEVE incluir: identificador do item, identificador da comanda, nome do serviço, nome do cliente, valor cobrado e data/hora de criação.
- **FR-003**: O sistema DEVE calcular e retornar `total_services` (contagem de itens) e `total_value` (soma dos preços) para o dia.
- **FR-004**: O sistema DEVE validar que o `id` (public_id do funcionário) pertence ao salão do usuário autenticado; retornar 404 se não encontrado.
- **FR-005**: Profissionais PODEM consultar apenas os próprios serviços; `admin` e `receptionist` PODEM consultar qualquer funcionário do salão.
- **FR-006**: Itens excluídos (`deleted_at IS NOT NULL`) NÃO DEVEM aparecer na lista.
- **FR-007**: A lista DEVE ser ordenada por data/hora de criação do item, do mais antigo para o mais recente.
- **FR-008**: O sistema DEVE retornar `employee_id` (public_id), `employee_name` e `date` (data consultada no formato YYYY-MM-DD) na resposta.

### Key Entities

- **Item de Comanda**: Serviço lançado em uma comanda; contém serviço prestado, profissional, preço e data/hora.
- **Comanda**: Agrupamento de itens por cliente; fornece o vínculo com o cliente para exibir `customer_name`.
- **Serviço**: Catálogo de serviços do salão; fornece `service_name`.
- **Funcionário**: Profissional cujos serviços estão sendo listados; identificado por `public_id` (inteiro).

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: O profissional visualiza seu resumo do dia em menos de 1 segundo para 95% das consultas.
- **SC-002**: 100% das requisições sem autenticação são rejeitadas antes de qualquer acesso a dados.
- **SC-003**: Profissionais não conseguem visualizar serviços de funcionários de outros salões em nenhuma circunstância.
- **SC-004**: O resumo financeiro (`total_value`) coincide com a soma exata dos itens listados, sem discrepâncias.

## Assumptions

- "Hoje" é definido pelo fuso horário America/Sao_Paulo (UTC-3) — mesmo fuso usado nos endpoints de agendamentos.
- O parâmetro `:id` na rota é o `public_id` inteiro do funcionário (mesmo tipo usado em `GET /api/availability`).
- Profissionais só podem consultar os próprios serviços; não podem ver serviços de outros profissionais mesmo dentro do mesmo salão.
- `price: null` em itens legados é tratado como 0 para o cálculo do total.
- Não há paginação nesta versão — o volume de serviços em um único dia por funcionário é suficientemente pequeno (tipicamente < 50).
- A feature é somente leitura (GET); não há criação ou modificação de dados.
