# Design: Ajustes Mobile PWA Funcionarias

**Data:** 2026-04-30  
**Status:** Aprovado para planejamento  
**Escopo:** Ajustes no app mobile de funcionarias e pontos necessarios no app principal para manter as regras consistentes.

## Contexto

O app mobile de funcionarias ja tem estrutura para Comandas, Agenda, Ganhos e Perfil. Este design ajusta a regra operacional para:

- Mostrar todas as comandas do salao na tela inicial mobile.
- Permitir que a funcionaria adicione servicos em comandas sem tornar a comanda "dela".
- Impedir fechamento de comanda pelo mobile.
- Calcular ganhos pela execucao dos servicos, nao pela comanda.
- Permitir solicitacao de vale pelo mobile com aprovacao no app principal.
- Permitir edicao basica de perfil e foto.

## Decisoes Aprovadas

1. Comanda nao fica ligada a uma funcionaria.
2. Cada item/servico da comanda fica ligado ao executor por `executor_employee_id`.
3. Mobile adiciona servico com executor igual a funcionaria logada.
4. Desktop/app principal exige escolher executor ao adicionar servico.
5. Mobile pode adicionar servico em qualquer comanda exceto `cancelada`.
6. Mobile nao pode fechar comanda; fechamento fica no app principal.
7. `Meus ganhos` tem filtros `Hoje`, `Semana`, `Mes` e `Personalizado`.
8. Previsao de ganhos = ganhos realizados no periodo + comissao estimada da agenda futura confirmada da funcionaria no mesmo periodo.
9. Solicitacao de vale cria vale `pending`; admin aprova/reprova na tela `Vales`.
10. Vale mobile pede `valor` e `observacao opcional`.
11. Foto de perfil usa upload real para Supabase Storage.

## Abordagem Escolhida

### B. Modelo por item + APIs mobile dedicadas

A comanda continua como entidade operacional do atendimento e do caixa, sem profissional dono. O item da comanda passa a carregar o executor. Isso preserva trabalho em equipe, permite que varias funcionarias atuem na mesma comanda e torna a comissao auditavel por servico executado.

Alternativas rejeitadas:

- **Patch minimo:** mais rapido, mas espalharia regra de comissao por telas e manteria ambiguidade sobre quem ganha.
- **Refatoracao ampla de comandas:** mais limpa no longo prazo, mas tem custo e risco maiores que o ajuste atual exige.

## Modelo de Dados

### Comandas e itens

Adicionar ou confirmar coluna em `cashier_ticket_items`:

- `executor_employee_id uuid null references employees(id)`

Regras:

- Novos itens criados pelo mobile sempre gravam `executor_employee_id` da sessao mobile.
- Novos itens criados pelo app principal exigem `executor_employee_id`.
- Itens legados podem ficar `null` ate migracao/backfill.
- A comanda (`cashier_tickets`) nao recebe `employee_id` de dono.

### Vales

Usar `employee_advances`, que ja aceita `pending`, `approved`, `rejected` e `quitado`.

Adicionar apenas se ainda nao existir:

- `requested_by_employee_id`: funcionario solicitante quando vier do mobile.
- `notes`: observacao opcional da funcionaria.
- `reviewed_by_user_id`, `reviewed_at`, `rejection_reason`: auditoria da decisao do admin.

Regra minima:

- Mobile cria `pending`.
- Admin aprova para `approved`.
- Admin reprova para `rejected`.
- Quitacao continua pelo fluxo atual de `Vales`.

### Perfil

Adicionar campo para foto em `employees`:

- `avatar_url text`

Regras:

- Perfil mobile le e grava foto em `employees.avatar_url`.
- Nome e telefone editados no mobile atualizam `employees.name` e `employees.phone`.
- Quando existir `profiles` do mesmo `user_id`, manter `profiles.name` e `profiles.phone` sincronizados para evitar divergencia em telas administrativas.
- Storage bucket: `profile-photos`.
- Salvar path publico ou URL conforme politica de Storage definida na implementacao; o valor persistido em `employees.avatar_url` deve ser diretamente renderizavel pela UI.

## Fluxos

### 1. Tela inicial de comandas

Rota mobile: `/mobile/comandas`.

Comportamento:

- Lista todas as comandas do salao, nao apenas da funcionaria.
- Exclui comandas `cancelada`.
- Mostra cards com cliente, status, total e resumo de servicos.
- Ao tocar, abre detalhe da comanda.
- Nao exibe acao de fechar comanda.

Responsividade:

- Mobile 320px: lista em cards, sem tabela.
- Tablet 768px: cards em coluna confortavel ou grid de 2 colunas se o layout mobile permitir.
- Desktop 1024px+: manter max-width do shell mobile se a rota mobile for aberta no desktop.
- Touch targets minimos de 44x44px.
- Sem overflow horizontal.

### 2. Adicionar servico em comanda

Mobile:

- Na tela de detalhe, botao `Adicionar servico`.
- Exibe lista de servicos ativos.
- Servicos inativos nao aparecem.
- Ao selecionar servico, cria item na comanda com:
  - `cashier_ticket_id`
  - `service_id`
  - `price`
  - `executor_employee_id` da funcionaria logada
  - metadados atuais ja usados pelo backend
- Bloqueia se comanda estiver `cancelada`.

App principal:

- Todo formulario de adicionar servico em comanda exige executor.
- Executor deve ser funcionario ativo do salao.
- Validacao server-side rejeita item sem executor para novas insercoes vindas do app principal.

Comissao:

- Comissao deve ser calculada a partir de `executor_employee_id` do item.
- Ao fechar/pagar comanda, geracao de `employee_commissions` usa executor do item.
- Se item legado nao tiver executor, manter comportamento atual apenas como compatibilidade e registrar risco no plano.

### 3. Restricao de fechamento

Mobile:

- Remover/ocultar qualquer botao de fechar/finalizar comanda.
- APIs chamadas pelo mobile nao devem permitir transicao para `finalizada`.
- Se usuario tentar via request manual sem permissao, retornar `403`.

App principal:

- Fechamento segue no caixa/comandas desktop conforme fluxo existente.

### 4. Meus ganhos

Rota mobile: `/mobile/ganhos`.

Filtros:

- `Hoje`
- `Semana`
- `Mes`
- `Personalizado` com data inicial e data final

Metricas:

- `Ganhos realizados`: soma de comissoes ja geradas para a funcionaria no periodo.
- `Previsao de ganhos`: ganhos realizados + comissao estimada de agendamentos futuros confirmados da funcionaria dentro do periodo.
- `Servicos/atendimentos`: contagem de servicos executados no periodo.
- `Detalhamento`: agrupamento por dia e servico quando houver dados.

Previsao:

- Considera apenas agenda futura confirmada.
- Usa servicos do agendamento e a regra de comissao do servico.
- Nao soma comandas abertas para evitar contagem duplicada ou receita ainda incerta.

### 5. Solicitar vale

Entrada:

- Botao `Solicitar vale` na tela `Ganhos`.

Formulario:

- `valor` obrigatorio.
- `observacao` opcional.

Resultado:

- Cria vale `pending` vinculado a funcionaria e salao.
- Mostra confirmacao `Solicitacao enviada`.
- Nao impacta imediatamente caixa, saldo ou comissao ate aprovacao.

App principal:

- Tela `Vales` mostra pendentes.
- Admin pode aprovar ou reprovar.
- Ao aprovar, vale entra no fluxo atual de vales ativos/aprovados.
- Ao reprovar, fica registrado como `rejected`.

### 6. Perfil

Rota mobile: `/mobile/perfil`.

Edicoes:

- Nome.
- Telefone.
- Senha.
- Foto de perfil.

Regras:

- Nome/telefone atualizam `employees` e sincronizam `profiles` quando houver perfil do mesmo `user_id`.
- Senha usa Supabase Auth; nao salvar senha em tabelas proprias.
- Foto faz upload para Supabase Storage com validacao de tipo e tamanho.
- UI mostra preview antes de salvar.
- Avatar usa foto quando existir; senao iniciais.

## APIs e Server Actions

Preferir APIs ou Server Actions pequenas e especificas:

- `GET /api/mobile/comandas`: lista todas comandas do salao, exceto canceladas.
- `GET /api/mobile/comandas/[id]`: detalhe da comanda.
- `POST /api/mobile/comandas/[id]/items`: adiciona servico com executor da sessao mobile.
- `GET /api/mobile/ganhos`: aceita `period`, `start`, `end`.
- `POST /api/mobile/vales`: cria solicitacao pendente.
- `PATCH /api/mobile/perfil`: atualiza nome/telefone.
- `POST /api/mobile/perfil/photo`: upload ou assinatura de upload, conforme padrao escolhido.
- `POST /api/mobile/perfil/password`: troca senha via Supabase Auth.

Todas as rotas validam:

- Sessao autenticada.
- Usuario ativo.
- Vinculo com `employees.user_id`.
- `salon_id` da sessao.
- Autorizacao por role.

## Estados de Erro

- Sem sessao: redirect para `/mobile/login`.
- Usuario sem funcionario vinculado: mensagem para falar com gestor.
- Comanda cancelada: impedir adicionar servico.
- Servico inativo: impedir adicionar e recarregar lista.
- Falha ao solicitar vale: manter dados digitados e mostrar erro.
- Falha no upload de foto: manter formulario e permitir tentar novamente.
- Periodo personalizado invalido: bloquear busca ate corrigir datas.

## Testes e Validacao

### Funcionais

- Mobile lista todas comandas do salao.
- Mobile nao mostra fechamento de comanda.
- Mobile adiciona servico com executor logado.
- Desktop exige executor ao adicionar servico.
- Fechamento gera comissao para executor do item.
- Ganhos por periodo retornam realizados corretos.
- Previsao soma apenas agenda futura confirmada.
- Solicitar vale cria `pending`.
- Admin aprova/reprova vale.
- Perfil edita nome, telefone, senha e foto.

### Responsividade obrigatoria

Validar conforme `lumy-design-system/project/RESPONSIVIDADE.md`:

- 320px mobile.
- 768px tablet.
- 1024px+ desktop.
- Menu mobile acessivel.
- Touch target >= 44x44px.
- Sem overflow horizontal.
- Tabelas viram cards no mobile quando aplicavel.

### Seguranca

- Funcionaria nao consegue criar item em salao diferente.
- Funcionaria nao consegue fechar comanda via mobile.
- Funcionaria nao consegue criar vale para outra pessoa.
- Upload de foto restringe tipo e tamanho.
- APIs desktop com service role preservam checagem explicita de `salon_id` e role.

## Fora de Escopo

- Push notifications.
- Chat com cliente.
- Pagamento pelo mobile.
- Aprovar vale pelo mobile.
- Modo offline completo.
- Migracao automatica perfeita de todos os itens legados sem executor; isso deve ser tratado no plano com estrategia segura.

## Riscos

- Itens legados sem executor podem afetar relatorios de ganhos ate backfill.
- Regras atuais de `employee_commissions` podem estar acopladas ao profissional da comanda ou a outro campo; plano deve auditar antes de alterar.
- `Vales` hoje pode tratar todo status diferente de `quitado` como ativo; UI precisa distinguir `pending`, `approved`, `rejected` e `quitado`.
- Storage precisa de politicas RLS corretas para evitar leitura/escrita entre saloes.

## Criterios de Pronto

- Spec implementado sem regressao no app principal.
- Mobile validado em 320px, 768px e 1024px.
- Mobile sem acao de fechar comanda.
- Comissao auditavel por item executado.
- Ganhos exibem periodo e previsao corretamente.
- Vale pendente aparece para admin na tela `Vales`.
- Perfil permite edicao e upload de foto.
- Build e typecheck passam.
