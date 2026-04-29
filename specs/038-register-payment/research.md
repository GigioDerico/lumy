# Research: Registrar Pagamento (038)

## Decisão 1: IDs numéricos no contrato sem trocar PK interna

**Decision**: adicionar `public_id integer GENERATED ALWAYS AS IDENTITY` em `cashier_tickets` e `payment_records`, com índice único em cada tabela; API usa `public_id` no contrato e mantém UUID como chave relacional interna.

**Rationale**:
- A clarificação da spec exige IDs numéricos públicos.
- O banco já opera com UUID em FKs e funções existentes; trocar PK seria arriscado e desnecessário.
- O padrão `public_id` já existe em `services`, `employees`, `appointments`, `profiles`.

**Alternatives considered**:
- Migrar PK UUID para integer: rejeitado por alto risco e impacto amplo.
- Converter UUID para hash numérico só na resposta: rejeitado por não ser estável e dificultar lookup.

---

## Decisão 2: Registrar pagamento e fechar comanda na mesma transação SQL

**Decision**: criar função `public.register_cashier_payment(...) RETURNS jsonb` para:
1. validar comanda (existência, tenant, status);
2. inserir pagamento atual;
3. recalcular total pago acumulado;
4. se acumulado >= `total_amount`, executar fechamento completo (marcar paga + comissões + auditoria);
5. retornar payload do pagamento criado.

**Rationale**:
- A feature exige consistência entre pagamento e fechamento quando atingir total.
- Fluxo financeiro com múltiplas escritas não pode depender de operações separadas no JS.
- SQL transacional evita estados parciais.

**Alternatives considered**:
- Fazer tudo no Route Handler com múltiplos `.insert/.update`: rejeitado por falta de transação real.
- Reusar `close_cashier_ticket` sem alteração: rejeitado porque a função atual exige soma exata e reinsere pagamentos do fechamento.

---

## Decisão 3: Regra de fechamento ao atingir/exceder total

**Decision**: ao registrar um pagamento, calcular `total_paid_after = SUM(payment_records.amount)` incluindo o novo valor; se `total_paid_after >= total_amount`, fechar a comanda na mesma função.

**Rationale**:
- Está alinhado à clarificação "executar fechamento completo".
- Cobre pagamento integral e sobrepagamento sem divergência de estado.

**Alternatives considered**:
- Fechar apenas quando soma exata: rejeitado porque a spec aceita excedente.
- Bloquear sobrepagamento: rejeitado por conflito com edge case definido.

---

## Decisão 4: Campo `reference`

**Decision**: aceitar `reference?: string` no body e ignorar na persistência (não salvar em tabela nem log adicional nesta feature).

**Rationale**:
- Clarificação explícita: campo opcional e não persistido.
- Mantém contrato compatível sem ampliar schema agora.

**Alternatives considered**:
- Persistir `reference` em `payment_records`: rejeitado por contrariar decisão de produto.

---

## Decisão 5: Autorização de papéis

**Decision**: permitir `admin` e `receptionist` na implementação técnica, mapeando o requisito funcional de caixa para o papel existente no banco.

**Rationale**:
- `profiles.role` atualmente aceita `admin | professional | receptionist`.
- Não existe `cashier` no CHECK constraint do schema.

**Alternatives considered**:
- Introduzir role `cashier` agora: rejeitado por expansão de escopo (migração de role + refatoração de permissões globais).

---

## Decisão 6: `recorded_by` no response

**Decision**: resposta inclui `recorded_by` como email do usuário autenticado (`supabase.auth.getUser().user.email`), enquanto `payment_records.recorded_by` continua sendo UUID interno do usuário.

**Rationale**:
- Contrato da função pede string identificável (`admin@studio.com`).
- Modelo de dados financeiro existente já grava UUID para rastreabilidade e joins futuros.

**Alternatives considered**:
- Retornar UUID no contrato: rejeitado por desalinhamento com especificação.
- Persistir email redundante no banco: rejeitado por desnormalização desnecessária.

---

## Decisão 7: Método legado em `cashier_tickets.payment_method`

**Decision**: quando houver fechamento no fluxo de pagamento, atualizar `cashier_tickets.payment_method` com o método do pagamento atual (último evento que acionou o fechamento).

**Rationale**:
- Coluna é legada e única; em múltiplos pagamentos não representa todos os métodos.
- Escolha simples, determinística e compatível com estrutura atual.

**Alternatives considered**:
- Calcular método predominante histórico: rejeitado por complexidade extra e baixo ganho.
- Salvar valor sentinela tipo "Múltiplos": rejeitado para evitar quebrar consumidores legados.

---

## Decisão 8: Compatibilidade com fechamento manual existente

**Decision**: não alterar endpoint `POST /api/commands/:id/close` nesta feature. O novo fluxo de pagamento usa função própria e impede novas gravações quando `is_paid=true`.

**Rationale**:
- Escopo da função #36 é registrar pagamento.
- Evita regressão em fluxo já implementado de fechamento manual.

**Alternatives considered**:
- Refatorar ambos endpoints para uma função única agora: rejeitado para reduzir risco e tempo da entrega atual.
