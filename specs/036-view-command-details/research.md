# Research: Visualizar Comanda Detalhes (036)

## Decisão 1: Criar rota dinâmica `[id]` dedicada

**Decision**: Implementar `app/api/commands/[id]/route.ts` para `GET /api/commands/:id`.

**Rationale**: O projeto já usa rotas dinâmicas para recursos por identificador (ex.: appointments). A spec exige consulta por ID no path, e não por query string.

**Alternatives considered**: Reusar `GET /api/commands/open` com filtro por query — rejeitado; mistura responsabilidades e não cumpre o contrato da função #34.

---

## Decisão 2: Autorização por role no backend

**Decision**: Permitir apenas `admin` e `cashier` na leitura de detalhes da comanda.

**Rationale**: A função especifica acesso restrito para caixa/admin. A validação no handler evita exposição de dados sensíveis para perfis não autorizados.

**Alternatives considered**: Liberar também `receptionist` por consistência com listagem de comandas — rejeitado para manter aderência estrita ao contrato desta função.

---

## Decisão 3: Isolamento por salão via `salon_id`

**Decision**: Buscar a comanda com filtro obrigatório em `salon_id` do profile autenticado.

**Rationale**: Garante multi-tenancy em nível de aplicação e evita leitura de comandas de outros salões.

**Alternatives considered**: Buscar somente por `id` e confiar em RLS — rejeitado; o endpoint usa service role client e precisa aplicar isolamento explicitamente.

---

## Decisão 4: Estratégia para `quantity` sem coluna no banco

**Decision**: Retornar `quantity: 1` para cada item nesta feature.

**Rationale**: A tabela `cashier_ticket_items` não possui coluna `quantity` atualmente. Cada registro representa um item lançado individualmente, então `1` preserva semântica e evita migration fora de escopo.

**Alternatives considered**: Adicionar migration para coluna `quantity` — rejeitado no plano da função #34 por ser endpoint read-only e não haver requisito explícito de alteração de schema.

---

## Decisão 5: Incluir hook de consumo no módulo `features/commands`

**Decision**: Criar `use-command-details.ts` e novos tipos no `features/commands/types.ts`.

**Rationale**: O padrão do projeto encapsula contratos API e hooks por feature. Mesmo sem tela final nesta etapa, o hook deixa o endpoint pronto para integração imediata no front.

**Alternatives considered**: Implementar apenas backend — rejeitado; reduziria reaproveitamento e consistência do módulo `commands`.
