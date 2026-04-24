# Research: Listar Comissões (Todos) (041)

## Decisão 1: Incluir todos os funcionários ativos, mesmo sem comissão

**Decision**: a listagem `commissions` incluirá todos os funcionários ativos (`deleted_at IS NULL`) do salão, com totais zerados quando não houver serviços pagos no período.

**Rationale**:
- Clarificação explícita da spec (resposta `B`).
- Facilita conferência financeira sem “funcionário desaparecendo” conforme filtro.
- Evita divergência entre visão operacional e folha de comissionamento.

**Alternatives considered**:
- Retornar apenas quem tem comissão > 0: rejeitado por contrariar clarificação.
- Retornar apenas quem teve serviços no período: rejeitado pelo mesmo motivo.

---

## Decisão 2: Regra de período e precedência de filtros

**Decision**:
- `from/to` prevalece quando ambos existem.
- Sem `from/to`, usar `period`.
- Sem qualquer filtro, tratar como `all`.
- `period=week` = semana calendário atual de segunda a domingo.

**Rationale**:
- Todas as regras foram definidas na etapa de clarificação.
- Reduz ambiguidade de comportamento entre frontend e backend.

**Alternatives considered**:
- `week` como últimos 7 dias: rejeitado (não foi a decisão final).
- Ignorar `period` quando faltasse uma das datas: rejeitado (deve validar erro).

---

## Decisão 3: Referência temporal de negócio

**Decision**: aplicar resolução de período e comparação de datas em `America/Sao_Paulo`.

**Rationale**:
- Alinhamento com clarificação da feature e operação local dos salões.
- Evita cortes inconsistentes de dia/semana na virada UTC.

**Alternatives considered**:
- `CURRENT_DATE` do banco sem timezone explícito: rejeitado por ambiguidade operacional.
- UTC como referência de filtro: rejeitado por desalinhamento com negócio.

---

## Decisão 4: Regra de `advances` no cálculo de `net_due`

**Decision**: `advances` somará somente adiantamentos com `status='approved'` e `paid_at` dentro do período efetivo da consulta.

**Rationale**:
- Clarificação aprovada para evitar desconto indevido por adiantamentos antigos/futuros.
- Preserva coerência de competência do período.

**Alternatives considered**:
- Somar `approved` sem filtrar `paid_at`: rejeitado.
- Somar `approved + pending`: rejeitado.

---

## Decisão 5: Campos de pagamento global nesta versão

**Decision**: enquanto não existir entidade formal de quitação por período, retornar:
- `paid=false` em todos os itens;
- `total_paid=0`;
- `total_pending=total_commissions`.

**Rationale**:
- Mantém contrato estável sem inferência artificial de pagamento.
- Foi decisão explícita da clarificação.

**Alternatives considered**:
- Considerar pago quando `net_due <= 0`: rejeitado por não representar quitação formal.
- Remover campos de pagamento do contrato: rejeitado por quebra de especificação.

---

## Decisão 6: Implementação via RPC SQL + Route Handler

**Decision**: criar função SQL dedicada (ex.: `get_commissions_summary`) com retorno `jsonb` e status (`ok`, `invalid_period`), chamada por `GET /api/finance/commissions-summary`.

**Rationale**:
- Centraliza regra de agregação e períodos em um único ponto.
- Reaproveita padrão aplicado em #39 e #40.
- Minimiza risco de cálculos divergentes na camada TypeScript.

**Alternatives considered**:
- Orquestrar múltiplas queries no Route Handler: rejeitado por complexidade e risco de inconsistência.
- Fazer toda a agregação no frontend: rejeitado por segurança e acoplamento.
