<!--
SYNC IMPACT REPORT
==================
Version change: (template) → 1.0.0
Added sections:
  - I. Arquitetura (Core Principles)
  - II. Multi-Tenancy (Core Principles)
  - III. Qualidade (Core Principles)
  - IV. Experiência do Usuário (Core Principles)
  - V. Segurança (Additional Constraints)
  - VI. Segmentação de Código (Development Workflow)
  - Governance
Templates updated:
  ✅ .specify/memory/constitution.md (this file)
  ✅ .specify/templates/plan-template.md (Constitution Check gates updated)
  ⚠ .specify/templates/spec-template.md (sem alterações necessárias)
  ⚠ .specify/templates/tasks-template.md (sem alterações necessárias)
Deferred items: none
-->

# Lumy Constitution

## Core Principles

### I. Arquitetura (NÃO-NEGOCIÁVEL)

O Lumy é construído sobre um stack fixo e não sujeito a revisão caso a caso:

- Next.js com App Router DEVE ser usado; Pages Router é proibido.
- TypeScript DEVE estar em strict mode; `any` implícito é proibido.
- Tailwind CSS com shadcn/ui (preset Nova, Radix por baixo) é o único sistema de estilo permitido.
- Supabase é o backend único: Postgres, Auth, Storage e Realtime. Nenhum outro banco ou serviço de auth pode ser introduzido sem emenda à constitution.
- Server Actions são PREFERIDAS sobre Route Handlers para mutações; Route Handlers ficam restritas a webhooks e endpoints que exigem cabeçalhos HTTP específicos.
- React Query (TanStack) gerencia todo cache de queries client-side; `useState` + `useEffect` para fetch é proibido.
- Zod valida todos os inputs em fronteiras do sistema: Server Actions, Route Handlers, variáveis de ambiente e formulários.

### II. Multi-Tenancy (CRÍTICO)

O isolamento de dados entre salões é invariante de segurança — nunca pode ser relaxado:

- Toda tabela transacional DEVE ter coluna `salon_id` do tipo `uuid` com NOT NULL.
- Row Level Security (RLS) DEVE estar habilitado em TODA tabela que contenha dados de tenant.
- As RLS policies são a fonte de verdade da autorização; código de aplicação não DEVE replicar essa lógica.
- Um usuário autenticado NUNCA pode ler ou escrever dados de outro salão — violações são bugs de segurança críticos.
- Testes de RLS são OBRIGATÓRIOS em qualquer PR que toque no schema do banco; PRs sem esses testes não podem ser mergeados.

### III. Qualidade

Padrões mínimos não-negociáveis para todo código entregue:

- TypeScript strict: sem `any` implícito; `unknown` + type guard quando o tipo for incerto.
- Componentes shadcn/ui são editados no próprio repositório em `components/ui/`; nunca reinstalados via CLI (o que sobrescreveria customizações).
- Formulários DEVEM usar `react-hook-form` com `zod` resolver; validação manual de formulário é proibida.
- Datas DEVEM ser armazenadas em UTC no banco e formatadas no cliente com `date-fns-tz` respeitando o fuso do salão.
- Valores monetários DEVEM ser armazenados como `integer` em centavos; `float` para dinheiro é proibido.

### IV. Experiência do Usuário

O produto serve dois contextos distintos com requisitos diferentes:

- Rotas `/mobile/*` são mobile-first e DEVEM ser instaláveis como PWA; touch targets mínimos de 44px.
- Rotas `/dashboard`, `/finance` e `/services` são otimizadas para desktop.
- Acessibilidade AA (WCAG 2.1) é o patamar mínimo; Radix entrega o baseline — nenhuma funcionalidade pode regredir abaixo desse nível.
- Performance: LCP DEVE ser menor que 2,5 s nas rotas críticas.
- Tabelas com mais de 100 linhas DEVEM ser virtualizadas (TanStack Virtual ou equivalente).

## Segurança

Requisitos de segurança adicionais que se aplicam a todo o sistema:

- Chaves de API de terceiros (Claude, Stripe, etc.) NUNCA podem estar em Client Components ou ser expostas ao bundle do browser; ficam exclusivamente em Server Actions ou Route Handlers.
- Toda mutação financeira (caixa, comissões, vales) DEVE gerar log de auditoria imutável com `user_id`, `salon_id`, timestamp e valor anterior/posterior.
- A `service_role` key do Supabase NUNCA pode ser instanciada fora de Server Actions ou Route Handlers com contexto de servidor.

## Segmentação de Código

Organização do repositório que reflete domínios de negócio:

- Feature-first: `src/features/{auth,appointments,pos,finance,ai-agent}` — cada feature encapsula seus próprios components, hooks, actions e tipos.
- `components/ui/` para componentes shadcn/ui; `components/shared/` para composições reutilizáveis do projeto.
- `src/lib/` para utilitários puros sem efeitos colaterais; `src/hooks/` para React hooks reutilizáveis.
- Imports de uma feature em outra DEVEM passar por uma interface pública explícita (`index.ts`); imports internos diretos entre features são proibidos.

## Governance

Esta constitution é o documento de maior autoridade no projeto Lumy e supersede qualquer convenção implícita, preferência pessoal ou prática anterior.

**Processo de emenda**:
1. Proposta documentada em PR com justificativa técnica e impacto.
2. Revisão obrigatória do responsável técnico do projeto.
3. Atualização dos templates dependentes no mesmo PR.
4. Bump de versão seguindo semver: MAJOR para remoção/redefinição de princípio, MINOR para adição de seção, PATCH para clarificações.

**Compliance**:
- Todo PR DEVE verificar aderência aos princípios I e II antes de aprovação.
- Violações de multi-tenancy ou exposição de chaves são bloqueantes — não podem ser mergeadas com exceções técnicas pendentes.
- Revisões de compliance acontecem a cada release de feature significativa.

**Version**: 1.0.0 | **Ratified**: 2026-04-19 | **Last Amended**: 2026-04-19
