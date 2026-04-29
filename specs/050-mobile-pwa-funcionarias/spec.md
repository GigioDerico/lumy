# Feature Specification: Lumy Mobile PWA (Funcionárias)

**Feature Branch**: `050-mobile-pwa-funcionarias`
**Created**: 2026-04-29
**Status**: Draft
**Input**: PWA mobile-first para funcionárias (role `professional`) com 4 áreas: Comandas, Agenda, Meus Ganhos e Perfil. Reaproveita backend Next.js + Supabase existentes. Login já existe no painel admin. Push notifications ficam para fase posterior.

---

## 1. Objetivo

Disponibilizar para a funcionária do salão um app instalável (PWA) que permite, no celular dela:

1. Acompanhar e operar as comandas em aberto do dia (suas e as do salão).
2. Consultar a própria agenda do dia/semana.
3. Visualizar quanto está ganhando no período (semana / mês), com detalhamento.
4. Gerenciar o próprio perfil (dados básicos, sair).

O app deve **reaproveitar ao máximo** o backend (Next.js API + Supabase) e o **Lumy Design System**. Não há cadastro novo: a funcionária loga com a mesma credencial do painel admin.

## 2. Personas e papéis

| Persona | Acesso ao app mobile |
|---|---|
| `professional` (funcionária do salão) | ✅ Acesso completo às 4 áreas |
| `admin` / `receptionist` | ✅ Acesso permitido, mas o caminho preferencial é o painel desktop. Mesma URL redireciona para `/mobile` se detectar viewport mobile (decisão fora deste escopo) |
| `cliente_final` | ❌ Não há mobile do cliente nesta fase |

**Identificador da funcionária**: `auth.uid()` mapeia para `employees.user_id` (relação já existente). Todas as queries do mobile filtram por esse vínculo via RLS quando o dado é "meu" (minha agenda, meus ganhos), e por `salon_id` quando é dado do salão (todas comandas em aberto).

## 3. User Scenarios

### US-01 — Login e entrada no app *(P1)*

A funcionária abre `app.lumy.../mobile` (ou instala o PWA). Se já está autenticada, vai direto para a tela inicial. Se não, vê a tela de login (mesmo Supabase Auth).

**Why this priority**: porta de entrada — sem isso nada funciona.

**Acceptance Scenarios**:
1. **Given** funcionária com sessão válida acessa `/mobile`, **then** é redirecionada para `/mobile/comandas` (tela inicial).
2. **Given** sessão expirada ou ausente, **when** acessa qualquer rota `/mobile/*` protegida, **then** é redirecionada para `/mobile/login`.
3. **Given** usuário com role diferente de `professional`/`admin` faz login em `/mobile`, **then** vê mensagem "Este app é exclusivo para profissionais" e botão "Sair".
4. **Given** funcionária instala o PWA pela primeira vez, **when** abre o ícone na home screen, **then** o app abre em modo standalone (sem barra do navegador) já na rota `/mobile`.

---

### US-02 — Comandas em aberto *(P1)*

> **Decisão de produto**: a funcionária enxerga **todas as comandas em aberto do salão** (não apenas as próprias) — para apoiar trabalho em equipe e cobertura entre profissionais.

A funcionária vê lista de comandas em aberto **do salão no dia atual**, com filtros (Todas / Em atendimento / Aguardando) e KPIs no topo (abertas, em atendimento, valor em aberto).

**Why this priority**: é a operação principal — é o que a funcionária usa o tempo todo durante o expediente.

**Acceptance Scenarios**:
1. **Given** existem comandas em aberto hoje, **when** funcionária acessa `/mobile/comandas`, **then** vê 3 KPIs no topo (qtd abertas, qtd em atendimento, valor em aberto) e a lista de cards.
2. **Given** lista carregada, **when** clica no chip "Em atendimento", **then** lista filtra para mostrar apenas comandas com status `em_atendimento`.
3. **Given** comanda com 2 serviços e 1 já realizado, **when** card é exibido, **then** mostra barra de progresso 1/2 e badge "Em atendimento".
4. **Given** clica em uma comanda, **when** detalhe abre, **then** vê dados do cliente, lista de serviços, valor total e ações disponíveis (adicionar serviço, marcar como realizado, fechar).
5. **Given** clica em "+ Nova" no header, **when** modal abre, **then** consegue criar comanda nova (cliente, serviços) reusando a mesma lógica do desktop.
6. **Given** lista vazia, **then** vê estado vazio com ilustração e CTA "Nova comanda".

**Edge cases**:
- Comanda criada por outra funcionária no mesmo segundo: lista atualiza ao puxar (pull-to-refresh) ou quando volta da tela de detalhe.
- Sem internet: mensagem "Sem conexão" no topo, botão tentar novamente.

---

### US-03 — Agenda do dia / semana *(P1)*

A funcionária vê os próprios agendamentos do dia, com possibilidade de navegar entre dias (swipe ou setas) e ver lista cronológica.

**Why this priority**: ela precisa saber a próxima cliente, horário e serviço para se organizar.

**Acceptance Scenarios**:
1. **Given** funcionária tem 3 agendamentos hoje, **when** acessa `/mobile/agenda`, **then** vê data atual no topo e lista cronológica com horário, cliente, serviço e status (Confirmado / Pendente / Concluído / Cancelado).
2. **Given** está em um dia, **when** desliza horizontalmente (swipe) ou toca em "<" / ">", **then** muda para o dia anterior/próximo.
3. **Given** clica em um agendamento confirmado sem comanda associada, **when** ação "Criar Comanda" é tocada, **then** comanda é gerada e funcionária navega para o detalhe da comanda.
4. **Given** dia sem agendamentos, **then** vê estado vazio "Sem atendimentos para este dia".

**Edge cases**:
- Agendamento cancelado: aparece riscado/em cinza, sem ação de criar comanda.
- Funcionária sem `user_id` mapeado em `employees`: mostra erro orientativo "Conta não vinculada a um profissional — fale com o gestor".

---

### US-04 — Meus Ganhos *(P2)*

A funcionária vê quanto faturou no período (Semana / Mês), com KPIs principais e detalhamento por dia.

**Why this priority**: é o motivador de uso do app entre expedientes; aumenta o engajamento.

**Acceptance Scenarios**:
1. **Given** funcionária acessa `/mobile/ganhos`, **then** vê toggle Semana/Mês, header com período (ex.: "27 de abr – 03 de mai"), total do período em destaque, contagem de serviços realizados e top serviço.
2. **Given** período "Semana", **when** carrega, **then** vê mini-gráfico de barras com Seg–Dom e destaque no dia atual.
3. **Given** 3 KPIs secundários, **then** vê: nº atendimentos, ticket médio, maior serviço.
4. **Given** lista "Detalhamento", **then** vê cards por dia (data, qtd serviços, total) clicáveis para expandir lista de serviços.
5. **Given** muda toggle para "Mês", **then** dados recarregam considerando mês atual.
6. **Given** período sem comissões, **then** vê estado vazio "Você ainda não tem ganhos neste período".

**Definição de "ganho"** *(travada)*: **comissão líquida** da funcionária — ou seja, o valor já calculado conforme regra de comissão de cada serviço (não o valor bruto do serviço), considerando apenas itens de comandas **fechadas/pagas** no período. Fonte: tabela/RPC de comissões já existente no módulo financeiro (reuso de `app/api/staff/[id]/services-today` + nova rota agregada). Detalhes em `research.md` D-03 e D-13.

---

### US-05 — Perfil *(P3)*

A funcionária vê os próprios dados (nome, função, email, telefone), acessa configurações básicas e sai do app.

**Acceptance Scenarios**:
1. **Given** acessa `/mobile/perfil`, **then** vê avatar (iniciais), nome, função (badge "Colaboradora"), email, telefone e especialidade.
2. **Given** seção "Configurações", **then** vê itens "Notificações" (placeholder, sem ação na MVP), "Privacidade e segurança" (link), "Sobre o app · vX.Y.Z".
3. **Given** clica em "Sair da conta", **then** confirmação aparece e ao confirmar a sessão é encerrada e funcionária volta para `/mobile/login`.

**Fora do escopo da MVP**: edição de avatar, edição de dados pessoais, notificações funcionais.

---

### US-06 — Navegação inferior + comportamento PWA *(P1)*

Bottom nav fixa com **4 abas** *(decisão travada)*: **Comandas** (home), **Agenda**, **Ganhos**, **Perfil**.

**Acceptance Scenarios**:
1. **Given** funcionária está em qualquer tela `/mobile/*`, **then** bottom nav fica fixa, com ícone ativo destacado em Plum.
2. **Given** PWA instalado, **when** abre offline com cache populado, **then** carrega o último estado conhecido da lista de comandas e exibe banner "Você está offline".
3. **Given** PWA instalado, **then** ícone, nome ("Lumy") e splash usam tokens do Design System.

---

## 4. Requisitos não-funcionais

| Categoria | Requisito |
|---|---|
| **Performance** | LCP ≤ 2.5s em 3G simulado; bundle inicial JS ≤ 150KB gzip para `/mobile` |
| **Acessibilidade** | WCAG 2.1 AA; touch targets ≥ 44×44px; foco visível; contrastes do DS já compatíveis |
| **Responsividade** | Validado em 320 / 360 / 414 / 768 / 1024px (gate obrigatório do projeto — `RESPONSIVIDADE.md`) |
| **Segurança** | RLS do Supabase faz toda a autorização; nenhum endpoint mobile pode ignorar RLS via service role |
| **Offline** | Tela inicial e detalhes acessados recentemente disponíveis em modo somente-leitura quando offline (Workbox stale-while-revalidate) |
| **Identidade visual** | Lumy Design System (Plum, Rose, Cream, Inter); conformidade verificada no checklist |
| **Tipografia/idioma** | pt-BR; datas/horas em America/Sao_Paulo |

## 5. Escopo

### Dentro
- Login (reuso da rota existente, com layout mobile)
- Lista de comandas em aberto + filtros + KPIs
- Detalhe de comanda + adicionar serviço + alterar status de item
- Criação de comanda manual
- Agenda diária (própria) com navegação entre dias
- Criar comanda a partir de agendamento (botão na agenda)
- Meus Ganhos (semana/mês) com KPIs e detalhamento
- Perfil + logout
- Manifest PWA + Service Worker (instalação + offline básico)

### Fora (fases futuras)
- Push notifications
- Edição de perfil/avatar
- Solicitar vale (já existe no admin; entra em fase 2)
- Despesas / fluxo de caixa pessoal
- Chat com cliente
- Modo escuro
- Internacionalização

## 6. Critérios de aceitação globais

A feature está pronta quando:

- [ ] Funcionária loga via mesma credencial do painel admin
- [ ] Todas as 5 telas (Comandas lista, Comanda detalhe, Agenda, Ganhos, Perfil) implementadas, responsivas e seguindo o DS
- [ ] PWA instalável (Lighthouse PWA ≥ 90)
- [ ] Lighthouse Mobile Performance ≥ 80, Accessibility ≥ 95
- [ ] Nenhum endpoint novo expõe dados além do que a funcionária já pode ver no admin (auditado via RLS)
- [ ] Checklist de responsividade aprovado (320/768/1024)
- [ ] Smoke test manual no iOS Safari e Chrome Android passa

## 7. Métricas de sucesso (pós-launch)

- DAU mobile / total funcionárias ≥ 50% em 30 dias
- Tempo até a 1ª comanda aberta no mobile < 2 min após login
- < 1% de erro 5xx nas rotas `/api/mobile/*`

## 8. Dependências

- Supabase Auth + RLS já configurados (✅ existe)
- `employees.user_id` populado para todas as funcionárias que usarão o app (verificar; pode ser pré-requisito de migração)
- Design System Lumy (✅ existe em `lumy-design-system/`)
- Endpoints atuais de comandas/appointments/staff (✅ existem; mapeamento detalhado em `research.md`)
