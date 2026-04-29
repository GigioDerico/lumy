# Caixa Operacional — Design Spec

## Objetivo

Criar a tela **Caixa** em `/caixa`, dentro do menu **Operação**, para substituir a experiência antiga de "Caixa (Beta)" com uma interface alinhada ao Lumy Design System.

A tela será focada na operação do dia atual:

- acompanhar status e resumo do caixa do dia;
- visualizar totais por forma de pagamento;
- listar comandas ativas;
- fechar qualquer comanda ativa pelo caixa;
- manter `/fluxo-caixa` separado como módulo financeiro histórico.

## Escopo da primeira versão

### Inclui

- Nova rota `/caixa`.
- Item **Caixa** no menu **Operação**.
- Resumo do caixa do dia usando dados já existentes.
- Cards de indicadores do dia.
- Resumo por forma de pagamento.
- Lista responsiva de comandas ativas.
- Botão **Fechar Comanda** para qualquer comanda ativa.
- Modal de fechamento com dados da comanda, cliente, serviços, atendentes e pagamentos.
- Reuso dos fluxos/API atuais sempre que possível.

### Não inclui

- Sangria nova.
- Suprimento novo.
- Fechamento formal de caixa se exigir novas regras, tabelas, APIs ou RPCs.
- Mudanças no módulo `/fluxo-caixa`.
- Relatórios históricos ou filtros por período.

Esses itens podem ser tratados em specs futuras.

## Referências visuais e design system

A referência visual principal é o protótipo Figma enviado pelo usuário, mas a implementação deve seguir o **Lumy Design System** como fonte de verdade.

Arquivos obrigatórios de referência:

- `lumy-design-system/project/SKILL.md`
- `lumy-design-system/project/README.md`
- `lumy-design-system/project/colors_and_type.css`
- `lumy-design-system/project/RESPONSIVIDADE.md`

Regras visuais obrigatórias:

- Inter como fonte única.
- Linguagem pt-BR em sentence case.
- Sem emoji na superfície do produto.
- Ícones via `lucide-react`.
- Fundo `bg-muted/30` no conteúdo principal.
- Cards `bg-card`, `rounded-2xl`, `border-border/60`, `shadow-sm`.
- Botões e badges com `rounded-full` quando aplicável.
- Cores semânticas do Lumy: verde para entradas/pagamentos positivos, vermelho para saídas, plum para ação/ativo.
- Cópia curta, direta e orientada à operação do salão.

## Arquitetura

### Rota

```
app/(dashboard)/caixa/page.tsx
```

A página server component renderiza o componente client principal:

```
features/caixa/components/caixa-page.tsx
```

### Estrutura de arquivos

```
features/caixa/
  index.ts
  types.ts
  components/
    caixa-page.tsx
    caixa-status-card.tsx
    caixa-kpi-cards.tsx
    resumo-pagamento-cards.tsx
    comandas-caixa-list.tsx
    fechar-comanda-caixa-dialog.tsx
```

O módulo pode reaproveitar hooks existentes de `features/commands`:

- `useCashierSummaryToday`
- `useOpenCommands`
- `useCloseCommand`

Também pode reaproveitar ou extrair lógica dos dialogs existentes:

- `features/comandas/components/fechar-comanda-dialog.tsx`
- `features/commands/components/command-details-dialog.tsx`
- `features/comandas/components/comanda-detail-dialog.tsx`

Se a implementação precisar alterar esses componentes, a mudança deve preservar os fluxos atuais em `/comandas` e `/recepcao`.

## Fontes de dados

### Resumo do caixa do dia

Endpoint existente:

```
GET /api/cashier/summary-today
```

Dados usados:

- `date`
- `cash_open`
- `summary.dinheiro`
- `summary.pix`
- `summary.cartao`
- `summary.total`
- `summary.transactions_count`
- `expenses.total_expenses`
- `expected_total`
- `actual_total`
- `difference`
- `closed`

### Comandas ativas

Endpoint existente:

```
GET /api/commands/open
```

Dados usados:

- `count`
- `open_commands[].id`
- `open_commands[].customer`
- `open_commands[].open_time`
- `open_commands[].total_amount`
- `open_commands[].items_count`
- `open_commands[].status`

### Detalhes da comanda no modal

Endpoint existente preferencial:

```
GET /api/commands/[id]
```

Dados usados:

- cliente: nome, telefone, e-mail quando disponível;
- abertura;
- total;
- itens da comanda;
- serviço;
- atendente;
- preço;
- status de pagamento.

Se esse endpoint não tiver todos os dados necessários, usar `/api/comandas/[id]` ou ajustar o endpoint existente sem duplicar regras de negócio.

### Fechamento da comanda

Endpoint existente:

```
POST /api/commands/[id]/close
```

Payload:

```json
{
  "payments": [
    { "method": "Dinheiro", "amount": 120.0 },
    { "method": "PIX", "amount": 80.0 }
  ]
}
```

O valor enviado continua em reais, seguindo o contrato atual de `CloseCommandPayload`.

## Interface

### Cabeçalho da página

Título:

```
Caixa
```

Subtítulo:

```
Controle as comandas e os pagamentos do dia.
```

Sem hero, sem cards decorativos e sem texto explicativo longo.

### Status do caixa

Componente: `CaixaStatusCard`

Exibe:

- status visual: aberto ou fechado;
- abertura desde horário, quando `cash_open` existir;
- operador, quando `cash_open.opened_by` existir;
- saldo atual com destaque;
- estado vazio se não houver abertura registrada.

Desktop:

- conteúdo de status à esquerda;
- saldo atual à direita.

Mobile:

- conteúdo empilhado;
- saldo em linha própria;
- sem overflow.

### KPIs principais

Componente: `CaixaKpiCards`

Cards:

- **Entradas**: `summary.total`;
- **Saídas**: `expenses.total_expenses`;
- **Vendas hoje**: pode usar `summary.total` nesta versão, pois a origem atual do resumo vem dos pagamentos do caixa;
- **Transações**: `summary.transactions_count`.

Layout:

- mobile: 1 coluna ou 2 colunas apenas se não houver aperto;
- tablet: 2 colunas;
- desktop: 4 colunas.

### Resumo por forma de pagamento

Componente: `ResumoPagamentoCards`

Cards:

- Dinheiro;
- PIX;
- Cartão;
- Total do dia.

Cada card mostra:

- label;
- valor;
- quantidade de transações quando disponível;
- ícone Lucide discreto.

### Comandas abertas

Componente: `ComandasCaixaList`

Desktop:

- layout tipo tabela/lista densa;
- colunas: hora, cliente, itens, status, valor, ação;
- ação principal: **Fechar Comanda**.

Mobile:

- tabela vira cards;
- cada card mostra cliente, telefone quando houver, abertura, quantidade de itens, status, valor e botão **Fechar Comanda**;
- botão com altura mínima de 44px;
- nenhum conteúdo deve exigir scroll horizontal.

Regras:

- listar qualquer comanda ativa retornada por `GET /api/commands/open`;
- permitir fechamento de qualquer comanda ativa, independentemente do status;
- não mostrar comandas `finalizada` ou `cancelada`.

### Modal de fechamento

Componente: `FecharComandaCaixaDialog`

O modal deve juntar os dados que hoje aparecem separados entre detalhes da comanda e fechamento.

Conteúdo:

- identificação da comanda;
- cliente;
- telefone, quando houver;
- abertura;
- lista de serviços;
- atendente de cada serviço;
- valor de cada serviço;
- total da comanda;
- formas de pagamento;
- total pago;
- restante;
- troco, se houver.

Pagamentos:

- padrão ao abrir: uma linha em **Dinheiro** com o valor total;
- permitir adicionar múltiplas formas;
- métodos suportados nesta versão: `Dinheiro`, `PIX`, `Cartão`;
- botão para preencher valor restante;
- bloquear confirmação se não houver pagamento ou se o total pago for menor que o total da comanda;
- manter suporte a troco quando total pago for maior que total.

Responsividade do modal:

- mobile: quase tela inteira, conteúdo rolável e rodapé fixo;
- tablet/desktop: modal centralizado com largura alvo `sm:max-w-3xl`;
- ações com toque >= 44x44px.

## Estados e erros

### Loading

- Skeleton nos cards de resumo.
- Skeleton na lista de comandas.
- Skeleton no modal enquanto detalhes da comanda carregam.

### Erro no resumo

Mostrar card de erro na área do resumo com ação:

```
Tentar novamente
```

### Erro nas comandas

Mostrar erro apenas na seção **Comandas abertas**, sem bloquear o restante da tela.

### Erro ao carregar detalhes

Mostrar mensagem dentro do modal:

```
Erro ao carregar comanda
```

Com ação **Tentar novamente** dentro do modal.

### Erro ao fechar

Mapear mensagens conhecidas:

| Erro | Mensagem |
|---|---|
| `comanda_not_found` | Comanda não encontrada |
| `already_closed` | Comanda já foi fechada |
| `invalid_amount` | Valor de pagamento inválido |
| `amount_mismatch` | Valor do pagamento não corresponde ao total |
| `unauthorized` | Sessão expirada |
| `forbidden` | Sem permissão para fechar comanda |

Após `already_closed`, invalidar a lista de comandas para remover ou atualizar a comanda.

### Estado vazio

Quando não houver comandas abertas:

```
Nenhuma comanda aberta no momento
```

Usar ícone Lucide em círculo suave, seguindo o padrão Lumy.

## Invalidação de dados

Ao fechar uma comanda com sucesso, invalidar:

- `["commands", "open"]`
- `["cashier", "summary-today"]`
- `["commands", "detail", ticketId]`
- `["commands", "details", ticketId]`
- `["comandas", "board"]`
- `["dashboard", "metrics"]`
- queries de pagamentos/vendas se a implementação já usa essas chaves no fluxo existente.

Também fechar o modal e exibir toast:

```
Comanda fechada com sucesso.
```

Sem ponto de exclamação.

## Permissões

Seguir permissões atuais dos endpoints:

- `admin`
- `receptionist`

Não criar regra nova nesta spec.

## Navegação

Adicionar no menu **Operação**:

```ts
{ href: "/caixa", label: "Caixa", icon: Wallet }
```

Ordem sugerida:

1. Visão geral
2. Agenda
3. Comandas
4. Caixa
5. Clientes
6. Colaboradores
7. Serviços

Manter **Fluxo de Caixa** no menu **Financeiro**.

## Responsividade obrigatória

Seguir `lumy-design-system/project/RESPONSIVIDADE.md`.

Validação mínima antes de considerar a implementação concluída:

1. Funciona em mobile 320px.
2. Funciona em tablet 768px.
3. Funciona em desktop 1024px+.
4. Menu está acessível no mobile.
5. Botões e ações têm pelo menos 44x44px.
6. Textos são legíveis com pelo menos 14px no mobile.
7. Lista/tabela de comandas vira cards no mobile.
8. Não há overflow horizontal.
9. Inputs de pagamento têm foco visível.
10. Modal é navegável e fechável por teclado.

## Testes e verificação

Verificações esperadas:

- TypeScript/build do projeto passa.
- `/caixa` renderiza com dados reais ou estado vazio.
- Cards carregam, exibem loading e erro corretamente.
- Lista de comandas funciona em mobile e desktop.
- Botão **Fechar Comanda** abre modal para qualquer comanda ativa.
- Modal exibe cliente, serviços, atendentes, total e pagamentos.
- Validação bloqueia pagamento incompleto.
- Fechamento bem-sucedido remove/atualiza a comanda na lista.
- Resumo do caixa é atualizado após fechamento.
- Teste visual em 320px, 768px e 1024px+ sem overflow horizontal.

## Critérios de aceite

- `/caixa` existe e aparece no menu **Operação**.
- `/fluxo-caixa` permanece no menu **Financeiro** sem alteração de propósito.
- A tela usa visual e vocabulário do Lumy Design System.
- A tela não cria sangria, suprimento ou fechamento formal de caixa nesta versão.
- Qualquer comanda ativa pode ser fechada pelo Caixa.
- O modal de fechamento mostra dados do cliente, serviços e atendentes antes do pagamento.
- O fechamento usa o endpoint atual de fechamento de comanda.
- Mobile, tablet e desktop passam no gate de responsividade.
