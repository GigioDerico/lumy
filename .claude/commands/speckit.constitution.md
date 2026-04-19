Crie a constitution do projeto Lumy seguindo estes princípios:

ARQUITETURA (não-negociável):
- Next.js 15 com App Router, TypeScript strict mode
- Tailwind CSS + shadcn/ui (Radix por baixo, preset Nova)
- Supabase como backend único: Postgres, Auth, Storage, Realtime
- Row Level Security (RLS) obrigatório em TODA tabela com dados de tenant
- Server Actions preferidas sobre Route Handlers quando possível
- React Query (TanStack) para cache de queries client-side
- Zod para validação de inputs em toda fronteira (API, forms, env vars)

MULTI-TENANCY (crítico):
- Toda tabela transacional tem coluna salon_id (tenant)
- Usuário autenticado só enxerga/escreve dados do próprio salão
- RLS policies são a fonte de verdade da autorização, não código da aplicação
- Testes de RLS são obrigatórios para qualquer PR que toque em schema

QUALIDADE:
- TypeScript strict, sem `any` implícito
- Componentes shadcn editados no próprio repo (não reinstalar)
- Formulários sempre com react-hook-form + zod resolver
- Datas sempre em UTC no banco, formatadas no cliente com date-fns-tz
- Dinheiro armazenado como integer em centavos, nunca float

EXPERIÊNCIA DO USUÁRIO:
- Mobile-first para rotas /mobile/* (PWA instalável)
- Desktop otimizado para /dashboard, /finance, /services
- Acessibilidade AA (Radix já entrega baseline, não regredir)
- Performance: LCP < 2.5s, tabelas virtualizadas acima de 100 linhas

SEGURANÇA:
- Chaves de API (Claude, Stripe, etc) só no servidor, nunca em client components
- Logs de auditoria em todas mutações financeiras (caixa, comissões, vales)
- Service role key do Supabase isolada em Server Actions/Route Handlers

SEGMENTAÇÃO DE CÓDIGO:
- Feature-first folders: src/features/{auth,appointments,pos,finance,ai-agent}
- components/ui para shadcn, components/shared para composições do projeto
- src/lib para utilitários puros, src/hooks para hooks React reutilizáveis
