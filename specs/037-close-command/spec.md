# Feature Specification: Fechar Comanda

**Feature Branch**: `037-close-command`  
**Created**: 2026-04-24  
**Status**: Draft  
**Input**: User description: "Função #35 — POST /api/commands/:id/close — Fechar comanda com cálculo automático de comissões por profissional, registro de pagamento e log de auditoria financeira."

## Clarifications

### Session 2026-04-24

- Q: Qual estratégia de arredondamento para o cálculo de comissão (centavos inteiros)? → A: Half-up clássico — arredonda `0.5` para cima (padrão contábil brasileiro); aplicar `ROUND(price * commission_rate / 100)` retornando inteiro em centavos.
- Q: A feature deve suportar pagamento dividido (split payment)? → A: Sim — o body aceita `payments[]` com método+valor por entrada; a soma DEVE ser igual a `total_amount`; cada entrada gera um `payment_record` independente.
- Q: Como tratar comissão quando o serviço do item foi soft-deletado antes do fechamento? → A: Usar `commission_rate` atual do serviço mesmo que soft-deletado — o valor contratado no momento da execução prevalece; `services.deleted_at` é ignorado no cálculo.
- Q: O recibo deve ser persistido/gerado em PDF ou retornado apenas inline? → A: Apenas JSON inline no response; nenhuma nova entidade `receipt` é criada — o recibo é regenerável a qualquer momento a partir da comanda fechada + `payment_records`. PDF e reimpressão ficam para feature futura.
- Q: Quais papéis podem fechar comandas? → A: `admin` e `receptionist` — mantém o padrão já estabelecido nas rotas de caixa (feature 035); a descrição original "cashier" é equivalente a `receptionist` no modelo Lumy.

## User Scenarios & Testing *(mandatory)*

### User Story 1 — Operador de caixa fecha uma comanda com pagamento (Priority: P1) 🎯 MVP

Um administrador ou operador de caixa finaliza uma comanda em aberto informando a forma de pagamento. O sistema marca a comanda como paga, registra o horário de fechamento e devolve um recibo com os dados principais (número, total, quantidade de itens, forma de pagamento, timestamp) para impressão ou exibição ao cliente.

**Why this priority**: É o fluxo central do caixa — sem o fechamento, o salão não consegue receber pagamento, gerar comissões nem fechar o dia. Todo o módulo financeiro depende deste endpoint.

**Independent Test**: Abrir uma comanda com 3 itens, chamar `POST /api/commands/:id/close` com `payment_method: "PIX"` e verificar que a comanda passa a `is_paid=true`, `close_time` preenchido e o recibo retornado contém os valores corretos.

**Acceptance Scenarios**:

1. **Given** comanda aberta com `is_paid=false` e `total_amount > 0`, **When** admin envia `POST /api/commands/:id/close` com `payments: [{ method: "PIX", amount: 540.00 }]`, **Then** recebe 200 com `id`, `customer_id`, `total_amount` em reais, `payments` (array com os métodos usados), `is_paid=true`, `closed_at` (ISO 8601 UTC) e objeto `receipt` contendo `number`, `total`, `items`, `timestamp`, `payments[]`.
2. **Given** comanda aberta com total R$ 540.00, **When** admin envia `payments: [{ method: "PIX", amount: 300.00 }, { method: "Dinheiro", amount: 240.00 }]`, **Then** a comanda é fechada e são criados 2 registros de pagamento (um por entrada); a resposta retorna `payments` com as duas entradas.
3. **Given** comanda sem cliente associado (`customer_id IS NULL`), **When** o fechamento é solicitado, **Then** o fechamento ocorre normalmente e `customer_id: null` é devolvido na resposta.
4. **Given** `payments` com soma diferente de `total_amount`, **When** o fechamento é solicitado, **Then** retorna 422 `AMOUNT_MISMATCH` e nenhum efeito colateral é gravado.
5. **Given** requisição sem autenticação, **When** o endpoint é chamado, **Then** retorna 401 `unauthorized`.
6. **Given** usuário autenticado sem permissão (ex.: `professional`), **When** o endpoint é chamado, **Then** retorna 403 `forbidden`.

---

### User Story 2 — Sistema gera comissões automáticas por profissional (Priority: P1)

Ao fechar uma comanda, o sistema calcula e grava a comissão devida a cada profissional que executou um item, usando o percentual configurado no serviço. Isso alimenta o fluxo de fechamento financeiro e a folha de comissões do salão.

**Why this priority**: Sem este cálculo, o salão não tem como remunerar corretamente os profissionais — é o motivo de negócio central para marcar a função como CRÍTICA.

**Independent Test**: Fechar uma comanda com 2 itens de profissionais distintos, cada item com serviço que possua `commission_rate` configurado, e verificar que foram criados 2 registros de comissão, um por item, com `amount = price × (commission_rate / 100)` e o `employee_id` correto.

**Acceptance Scenarios**:

1. **Given** comanda aberta com 3 itens (profissional A × 2, profissional B × 1), cada serviço com `commission_rate=30`, **When** a comanda é fechada, **Then** são criados 3 registros de comissão — 2 para A e 1 para B — com `amount` correto por item.
2. **Given** item com serviço de `commission_rate=0`, **When** a comanda é fechada, **Then** o registro de comissão é criado com `amount=0` (coerente com o percentual configurado).
3. **Given** item soft-deletado (`deleted_at IS NOT NULL`), **When** a comanda é fechada, **Then** esse item NÃO gera comissão.
4. **Given** falha na criação de comissões, **When** o fechamento é solicitado, **Then** a transação inteira é revertida e a comanda permanece aberta (sem efeitos parciais).

---

### User Story 3 — Sistema registra pagamento e gera log de auditoria (Priority: P1)

Cada fechamento produz um registro de pagamento (para conciliação de caixa) e uma entrada imutável de auditoria financeira com o usuário responsável, valores anterior e posterior. Isso atende ao Princípio V da constitution e permite auditoria de fechamentos.

**Why this priority**: Conformidade obrigatória — toda mutação financeira exige log imutável (Constitution §Segurança). Sem isso, o fechamento é não-conforme e não pode ir a produção.

**Independent Test**: Fechar uma comanda e verificar que foi criado 1 registro de pagamento com `amount`, `payment_method`, `paid_at`, `recorded_by=<user_id>` e 1 entrada no log de auditoria financeira com `salon_id`, `user_id`, `before` (is_paid=false) e `after` (is_paid=true).

**Acceptance Scenarios**:

1. **Given** comanda aberta, **When** é fechada por um admin, **Then** um registro de pagamento é criado com `recorded_by` igual ao `user_id` do admin e `amount` igual ao total da comanda.
2. **Given** comanda fechada com sucesso, **When** a operação é concluída, **Then** existe uma entrada no log de auditoria financeira contendo `salon_id`, `user_id`, ação `cashier_ticket.close`, valores `before`/`after` e `created_at`.

---

### Edge Cases

- **Comanda não existe** (`id` desconhecido no salão do usuário): retorna 404 `COMANDA_NOT_FOUND`.
- **Comanda já fechada** (`is_paid=true`): retorna 409 `ALREADY_CLOSED`; nenhuma comissão, pagamento ou log adicional é criado.
- **Forma de pagamento inválida** (qualquer entrada fora de `Dinheiro | PIX | Cartão`): retorna 400 `INVALID_PAYMENT`; nenhum efeito colateral.
- **Array `payments` vazio ou ausente**: retorna 400 `INVALID_PAYMENT` (pelo menos uma entrada é obrigatória).
- **Entrada de pagamento com `amount ≤ 0`**: retorna 422 `INVALID_AMOUNT`.
- **Soma dos `payments.amount` ≠ `total_amount`**: retorna 422 `AMOUNT_MISMATCH`; o fechamento é recusado.
- **Valor total da comanda inválido** (`total_amount ≤ 0`): retorna 422 `INVALID_AMOUNT`; o fechamento é recusado.
- **Comanda de outro salão**: tratada como 404 para evitar enumeração (isolamento multi-tenant).
- **Comanda soft-deletada** (`deleted_at IS NOT NULL`): tratada como 404.
- **Comanda sem itens**: se `total_amount = 0` retorna 422 `INVALID_AMOUNT` (cobre comandas vazias acidentais).
- **Erro interno durante escrita em banco**: retorna 500 `SERVER_ERROR` e a transação é revertida atomicamente (nenhum estado parcial permanece).
- **Requisição sem autenticação**: retorna 401 `unauthorized`.
- **Usuário sem permissão de caixa**: retorna 403 `forbidden`.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: O sistema DEVE aceitar `POST /api/commands/:id/close` com body contendo `payments: Array<{ method: string; amount: number }>` — valores em reais com 2 casas decimais.
- **FR-002**: O sistema DEVE validar que `payments` é um array com pelo menos 1 entrada e que cada `payments[i].method ∈ { "Dinheiro", "PIX", "Cartão" }`; caso contrário retorna 400 `INVALID_PAYMENT`.
- **FR-002a**: O sistema DEVE validar que cada `payments[i].amount > 0`; caso contrário retorna 422 `INVALID_AMOUNT`.
- **FR-002b**: O sistema DEVE validar que `SUM(payments[i].amount) == total_amount` (convertido para centavos na comparação); caso contrário retorna 422 `AMOUNT_MISMATCH`.
- **FR-003**: O sistema DEVE localizar a comanda pelo `id` dentro do salão do usuário autenticado; se não encontrar, retorna 404 `COMANDA_NOT_FOUND`.
- **FR-004**: O sistema DEVE rejeitar com 409 `ALREADY_CLOSED` quando `is_paid=true`.
- **FR-005**: O sistema DEVE rejeitar com 422 `INVALID_AMOUNT` quando `total_amount ≤ 0`.
- **FR-006**: O sistema DEVE atualizar atomicamente, na mesma transação, os seguintes efeitos: (a) marcar comanda como paga com `close_time = now()` e `payment_method` setado à entrada de pagamento de maior valor (ou à primeira em caso de empate) para fins de listagem/legado; (b) criar uma comissão por item não deletado; (c) criar um `payment_record` por entrada em `payments[]`; (d) criar entrada no log de auditoria financeira.
- **FR-007**: Cada comissão DEVE ser calculada como `amount = ROUND(price × commission_rate / 100)` usando arredondamento half-up (0.5 → 1), onde `price` está em centavos, `commission_rate` é percentual com 2 casas decimais, e `amount` é armazenado em centavos inteiros.
- **FR-008**: Itens (`cashier_ticket_items`) com `deleted_at IS NOT NULL` NÃO DEVEM gerar comissão. Já serviços (`services`) com `deleted_at IS NOT NULL` DEVEM continuar sendo usados como fonte de `commission_rate` — a comanda aberta referencia o valor contratado no momento da execução.
- **FR-009**: Cada `payment_record` DEVE conter `cashier_ticket_id`, `payment_method` (da entrada correspondente), `amount` (centavos, da entrada correspondente), `paid_at`, `recorded_by` (user_id) e `salon_id`.
- **FR-010**: A entrada de auditoria DEVE conter `salon_id`, `user_id`, identificador da ação (ex.: `cashier_ticket.close`), valores `before` (snapshot com `is_paid=false`, `total_amount`) e `after` (snapshot pós-update incluindo `payments[]`).
- **FR-011**: A resposta 200 DEVE conter: `id`, `customer_id` (pode ser null), `total_amount` em reais (decimal com 2 casas), `payments: Array<{ method, amount }>` em reais, `is_paid=true`, `closed_at` (ISO 8601 UTC) e objeto `receipt { number, total, items, timestamp, payments }`.
- **FR-012**: `receipt.number` DEVE ser o `id` da comanda; `receipt.items` DEVE ser a quantidade de itens não deletados; `receipt.total` DEVE ser o `total_amount` em reais; `receipt.payments` DEVE refletir as mesmas entradas de `payments` da resposta.
- **FR-013**: Somente usuários com papel `admin` ou `receptionist` PODEM fechar comandas; outros papéis recebem 403.
- **FR-014**: Requisições sem autenticação válida DEVEM receber 401.
- **FR-015**: O isolamento por salão DEVE ser garantido — um usuário não pode fechar comanda de outro salão (comportamento idêntico a "não encontrado").
- **FR-016**: Em caso de falha em qualquer passo (update, comissão, pagamento, auditoria), a transação DEVE ser revertida e retornado 500 `SERVER_ERROR` sem efeitos parciais.
- **FR-017**: O sistema DEVE aceitar comandas sem `customer_id` (avulsas) e devolver `customer_id: null` na resposta.

### Key Entities

- **Comanda (cashier_ticket)**: Agrupamento de serviços consumidos; possui `is_paid`, `payment_method`, `total_amount` (centavos), `close_time`, `customer_id` opcional, `salon_id`, `deleted_at`.
- **Item de Comanda (cashier_ticket_item)**: Serviço individual dentro da comanda; possui `employee_id`, `service_id`, `price` (centavos), `deleted_at`.
- **Serviço (service)**: Catálogo; fornece `commission_rate` (percentual 0–100 com 2 casas decimais) usado no cálculo de comissões.
- **Comissão (employee_commission)**: NOVA entidade — registra o valor devido a um profissional por item de comanda fechada. Atributos: `employee_id`, `cashier_ticket_item_id`, `amount` (centavos), `salon_id`, `created_at`.
- **Registro de Pagamento (payment_record)**: NOVA entidade — relação 1:N com `cashier_ticket` (uma comanda pode ter múltiplos pagamentos em caso de split). Atributos: `cashier_ticket_id`, `payment_method`, `amount` (centavos), `paid_at`, `recorded_by` (user_id), `salon_id`.
- **Log de Auditoria Financeira (financial_audit_log)**: Entidade existente; recebe a entrada imutável com `salon_id`, `user_id`, ação, `before`, `after`, `created_at`.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% dos fechamentos com payload válido completam em menos de 1 segundo em P95.
- **SC-002**: 100% dos fechamentos geram exatamente 1 entrada no log de auditoria financeira.
- **SC-003**: 100% dos itens não deletados geram exatamente 1 registro de comissão após o fechamento.
- **SC-004**: 0% de estados parciais — em caso de falha, a comanda permanece aberta e nenhum registro auxiliar (comissão, pagamento, auditoria) é criado.
- **SC-005**: 100% das requisições sem autenticação retornam 401 antes de qualquer acesso a dados.
- **SC-006**: 100% das requisições de usuários sem permissão retornam 403.
- **SC-007**: 100% das tentativas de fechar comanda já fechada retornam 409 sem efeitos colaterais.

## Assumptions

- Os papéis autorizados para fechar comandas são `admin` e `receptionist` — a descrição original menciona "cashier" como papel, mas o sistema Lumy usa `receptionist` como equivalente operacional (confirmado em clarify).
- `total_amount` já reflete a soma correta dos itens no momento do fechamento (mantido pelas features de adicionar/remover itens); o endpoint de fechamento NÃO recalcula o total.
- `commission_rate` está armazenado como percentual (0 a 100) com 2 casas decimais; o cálculo `price × rate / 100` usa arredondamento half-up (padrão contábil) para o inteiro mais próximo em centavos.
- `close_time` é gravado em UTC (`now()` no Postgres) e serializado como ISO 8601 na resposta (`closed_at`).
- `total_amount` retornado na resposta é convertido para reais (divisão por 100 com 2 casas decimais).
- `employee_commissions` e `payment_records` são tabelas novas que serão criadas em migrações desta feature; ambas DEVEM ter `salon_id` NOT NULL e RLS habilitada (Constitution §II).
- A constitution exige que mutações financeiras gerem log imutável (Princípio V §Segurança) — essa entrada é inseparável do fechamento.
- Não há estorno de fechamento nesta feature — reabrir uma comanda ficará para feature futura.
- A resposta segue o contrato documentado no catálogo (campo `closed_at`, não `close_time`, na resposta pública).
- O objeto `receipt` na resposta é uma projeção inline dos dados da comanda fechada — não é persistido em tabela própria. `receipt.number` = `cashier_ticket.id`. Geração de PDF e reimpressão ficam para feature futura.
