# Feature Specification: Lançar Serviço na Comanda

**Feature Branch**: `033-comanda-add-service`  
**Created**: 2026-04-23  
**Status**: Draft  
**Input**: User description: "Lançar Serviço na Comanda — POST /api/commands/add-service"

## User Scenarios & Testing *(mandatory)*

### User Story 1 — Lançar serviço em comanda aberta (Priority: P1)

Um profissional autenticado seleciona um cliente e um serviço e registra o item na comanda aberta desse cliente. O sistema localiza a comanda aberta existente, insere o item com o preço informado e atualiza o total da comanda. O profissional recebe confirmação imediata com os dados do item criado e o novo total da comanda.

**Why this priority**: É o fluxo principal do módulo de caixa móvel — sem ele nenhum serviço pode ser cobrado.

**Independent Test**: Pode ser testado enviando `customer_id`, `service_id` e `price` com um cliente que já tem comanda aberta; o retorno 201 com `comanda_updated.total_amount` correto confirma sucesso.

**Acceptance Scenarios**:

1. **Given** um profissional autenticado e um cliente com comanda aberta, **When** envia `customer_id`, `service_id` e `price`, **Then** recebe 201 com o item criado e o total da comanda atualizado.
2. **Given** um profissional autenticado e um cliente sem comanda aberta, **When** envia `customer_id`, `service_id` e `price`, **Then** o sistema cria uma nova comanda e retorna 201 com o item.
3. **Given** um profissional autenticado, **When** envia `service_id` inválido ou de outro salão, **Then** recebe 404 `service_not_found`.
4. **Given** uma requisição sem autenticação, **When** tenta lançar serviço, **Then** recebe 401 `unauthorized`.
5. **Given** uma requisição autenticada sem `customer_id`, **When** enviada, **Then** recebe 400 `validation_error`.

---

### User Story 2 — Lançar serviço com preço personalizado (Priority: P2)

O profissional pode informar um preço diferente do preço padrão do serviço (ex.: promoção, negociação). O sistema aceita o preço fornecido e o registra sem sobrescrever o valor cadastrado no serviço.

**Why this priority**: Salões frequentemente praticam preços negociados por cliente. O campo `price` obrigatório no request já prevê isso, mas o critério de aceitação precisa estar explícito.

**Independent Test**: Enviar `price` diferente do preço padrão do serviço e verificar que o item é criado com o valor enviado, não o cadastrado no serviço.

**Acceptance Scenarios**:

1. **Given** um serviço com preço padrão de R$ 100,00, **When** o profissional envia `price: 80.00`, **Then** o item é criado com `price: 80.00` e o total da comanda reflete R$ 80,00.
2. **Given** `price: 0`, **When** enviado, **Then** o sistema aceita (serviço gratuito/cortesia).
3. **Given** `price` negativo, **When** enviado, **Then** recebe 400 `validation_error`.

---

### Edge Cases

- O que acontece se o cliente tiver mais de uma comanda aberta? O sistema usa a mais recente (por data de abertura) e lança o serviço nela.
- O que acontece se `customer_id` não pertencer ao salão do profissional? Retorna 404 `customer_not_found`.
- O que acontece se dois profissionais lançarem serviços simultaneamente na mesma comanda? A atualização de `total_amount` deve ser atômica (incremento, não substituição).
- O que acontece se `price` for omitido? Retorna 400 `validation_error` — o campo é obrigatório.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: O sistema DEVE permitir que profissionais autenticados lancem serviços na comanda de um cliente informando `customer_id`, `service_id` e `price`.
- **FR-002**: O sistema DEVE buscar uma comanda aberta para o cliente; se não existir, DEVE criar uma nova automaticamente.
- **FR-003**: O sistema DEVE validar que `service_id` pertence ao salão do profissional autenticado e não está excluído.
- **FR-004**: O sistema DEVE validar que `customer_id` pertence ao salão do profissional autenticado.
- **FR-005**: O sistema DEVE registrar o item com o `price` fornecido na requisição (não o preço padrão do serviço).
- **FR-006**: O sistema DEVE atualizar o total da comanda de forma atômica para suportar lançamentos simultâneos.
- **FR-007**: O sistema DEVE retornar 201 com os dados do item criado e o estado atualizado da comanda (id, total e contagem de itens).
- **FR-008**: O sistema DEVE rejeitar `price` negativo com 400 `validation_error`.
- **FR-009**: O sistema DEVE registrar o profissional responsável pelo item lançado; para `professional`, usar o funcionário vinculado à sessão; para `admin`/`receptionist`, exigir `employee_public_id`.
- **FR-010**: Somente usuários com papel `admin`, `receptionist` ou `professional` PODEM lançar serviços e criar novas comandas automaticamente — todos os papéis têm o mesmo escopo de criação.

### Key Entities

- **Comanda**: Agrupa serviços consumidos por um cliente em uma visita; possui status aberto/fechado, data de abertura e total acumulado.
- **Item de Comanda**: Registro de um serviço lançado na comanda; contém o serviço, o profissional responsável e o preço praticado.
- **Serviço**: Catálogo de serviços do salão; usado para validar o `service_id` informado.
- **Cliente**: Titular da comanda; validado por pertencimento ao salão.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: O lançamento de serviço completa em menos de 1 segundo para 95% das requisições.
- **SC-002**: O total da comanda permanece consistente após lançamentos simultâneos por múltiplos profissionais (zero inconsistência de dados).
- **SC-003**: 100% das requisições sem autenticação válida são rejeitadas antes de qualquer acesso a dados.
- **SC-004**: O profissional recebe confirmação do lançamento sem precisar realizar ações adicionais na tela.

## Clarifications

### Session 2026-04-23

- Q: Todos os papéis autorizados (admin, receptionist, professional) podem criar uma nova comanda automaticamente, ou apenas admin/receptionist? → A: Todos os papéis (admin, receptionist, professional) criam comanda automaticamente.

## Assumptions

- O profissional responsável pelo item é extraído automaticamente da sessão autenticada quando o usuário é `professional`; lançamentos feitos por `admin`/`receptionist` informam `employee_public_id`.
- Se houver múltiplas comandas abertas para o mesmo cliente, a mais recente (maior data de abertura) é usada.
- O isolamento por salão é garantido pelo perfil do usuário autenticado, não por parâmetro da requisição.
- `price: 0` é válido (serviços cortesia/gratuitos são uma prática comum em salões).
- A feature não inclui remoção ou edição de itens já lançados (escopo separado).
- Não há limite máximo de itens por comanda nesta versão.
