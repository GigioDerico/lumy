# Temas por estabelecimento — plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox syntax for tracking. Método recomendado: execução direta nesta sessão. Revisão do plano não autoriza iniciar sua execução.

**Goal:** Permitir escolher e editar a identidade visual de cada empresa, com temas Salão e Barbearia em todas as suas superfícies.

**Architecture:** Persistir dois campos de texto com valores restritos por CHECK em `salons`; resolver o tema no servidor e renderizar um contêiner com variáveis CSS. Compartilhar catálogo e seletores entre criação e edição, preservar os RPCs atuais e migrar cores de identidade para tokens.

**Tech Stack:** Next.js 16.2.4, React 19.2.4, Tailwind 4, Zod 4, Supabase/Postgres.

**Spec:** `docs/superpowers/specs/2026-10-02-temas-estabelecimento-design.md`

## Global Constraints

- Tipos: `salon`, `barbershop`, `mixed`. Temas: `salon`, `barbershop`.
- Padrão e fallback: `salon`; preservar a aparência das empresas existentes.
- Só o administrador geral altera tipo e tema; validar também na Data API.
- Aplicar as cores exatas da especificação; contraste 4,5:1 em texto e 3:1 em controles/texto grande.
- Validar 320px, 768px e 1024px+, controles de 44x44px, menu acessível e ausência de overflow.
- Ler os guias relevantes em `node_modules/next/dist/docs/` antes de alterar APIs Next.js.
- Aplicar migração antes de publicar o código; não criar empresas ou usuários reais para validar sem autorização.
- Usar “Estabelecimento”, “Empresa”, “Equipe” e “Profissionais” nos textos compartilhados apropriados.

## Revisão de 02/10/2026

Plano revisado contra os layouts, RPCs, formulário, portais Radix, toaster global e guias locais do Next.js. As correções abaixo refinam a execução sem mudar as escolhas de produto da especificação.

- A prévia é um escopo CSS isolado e nunca modifica o documento.
- Migração em produção ocorre apenas depois da validação local, imediatamente antes da publicação.
- Defaults compatíveis distinguem campo ausente de valor inválido; fallback visual não autoriza gravar dados inválidos.
- Atualização do tema em sessões abertas exige atualização de dados; invalidar caminhos em outra sessão não envia uma atualização ao navegador do profissional.
- Validação de autorização usa os papéis reais em ambiente isolado; service role sozinho não demonstra que a Data API está protegida.

## Review Focus

- Tipo Barbearia com tema Salão escolhido manualmente: respeitar o tema explícito.
- Tema inválido ou ausente: renderizar Salão e rejeitar gravação inválida.
- Navegação empresa → painel geral → outra empresa: remover cores anteriores, inclusive em portais.
- Atualização sem uma linha retornada: mostrar falha, nunca anunciar sucesso.
- Falha na criação: evitar identidade parcialmente salva e preservar rollback do usuário Auth.

### Task 1: Catálogo, tokens e aplicação do tema

**Files:** criar `features/establishment-theme/theme.ts`, `features/establishment-theme/components/theme-boundary.tsx`, `features/establishment-theme/components/document-theme-sync.tsx`; alterar `app/globals.css`.

**Interfaces:** `BusinessType = 'salon' | 'barbershop' | 'mixed'`; `VisualTheme = 'salon' | 'barbershop'`; `resolveVisualTheme(value: unknown): VisualTheme`; `getSuggestedTheme(type: BusinessType): VisualTheme`; `ThemeBoundary({theme: VisualTheme, children: React.ReactNode})` apenas delimita CSS; `DocumentThemeSync({theme: VisualTheme})` é exclusivo do layout de uma página, nunca de uma prévia.

- [ ] Criar catálogo com nomes e cores exatos da spec, defaults e helpers puros.
- [ ] Definir tokens semânticos para principal/hover, destaque, fundo, texto, bordas, superfícies e séries de gráfico; manter compatibilidade dos tokens existentes durante a migração dos componentes. Redefinir também as variáveis semânticas em cada escopo: alterar apenas `--lumy-*` no filho não basta quando `--primary` foi resolvido no ancestral. Mapear diferenças atuais de hover/superfície individualmente para preservar o tema Salão.
- [ ] Renderizar `data-visual-theme` no contêiner no servidor. A prévia usa somente esse contêiner. O layout da página monta `DocumentThemeSync`, que aplica o tema ao documento para portais e toaster em `useLayoutEffect`. Controlar montagens por identificador de proprietário: um cleanup antigo não pode apagar um tema mais novo, nem restaurar atributo capturado de uma página já desmontada. Sem proprietário ativo, remover o atributo e usar a paleta institucional. Layouts de admin e autenticação declaram explicitamente o tema institucional. Conferir montagem/cleanup duplo em Strict Mode.
- [ ] Conferir fallback de valores desconhecidos e contraste das combinações em cálculo local; validar que trocar atributo altera apenas cores.

### Task 2: Persistência e proteção no banco

**Files:** criar migração via `supabase migration new establishment_themes`; usar como referência `supabase/migrations/20260527220000_register_salon_admin_by_platform_v2.sql` e `supabase/migrations/20260623174413_booking_params.sql`.

**Interfaces:** `salons.business_type` e `salons.visual_theme`, texto NOT NULL DEFAULT 'salon', com CHECK dos enums. Novo RPC `register_establishment_admin_by_platform(p_user_id uuid, p_name text, p_salon_name text, p_plan_id text, p_business_type text, p_visual_theme text) RETURNS jsonb` com `{salon_id}`.

- [ ] Consultar definição atual dos RPCs, RLS, triggers e grants no banco do Lumy antes de escrever a migração.
- [ ] Adicionar colunas e constraints. Criar RPC novo restrito ao service role que chama o RPC atual e atualiza tipo/tema na mesma transação; preservar todas as validações e rollback. Validar os seis argumentos antes da criação; o novo RPC não captura e ignora exceções. Qualquer falha reverte empresa e perfil, incluindo a chamada ao RPC antigo. Fixar `search_path`, qualificar objetos e revogar EXECUTE de PUBLIC, anon e authenticated para a nova função.
- [ ] Adicionar trigger BEFORE UPDATE que bloqueia mudanças nesses campos para sessões diferentes de service role e de perfis ativos com `is_platform_admin = true`; comparar OLD/NEW com `IS DISTINCT FROM` e manter a alteração de nome/configurações comuns permitida. Obter identidade de `auth.uid()`/`auth.role()` e do perfil persistido, nunca de user_metadata. Uma função SECURITY DEFINER não pode interpretar seu próprio `current_user` privilegiado como autorização do chamador. Se necessário para ler o perfil sem recursão RLS, colocar o helper em schema privado, com search_path fixo e grants mínimos. Não ampliar RLS de `salons`; o fluxo admin usa a ação existente com service role.
- [ ] Estender `public_get_salon(uuid)` com os campos dentro do objeto `salon`, preservando a definição vigente e seus grants, preços, promoções, filtro de empresas e parâmetros de agendamento.
- [ ] Validar a migração em banco local ou branch de desenvolvimento com fixtures, incluindo transação revertida, defaults e compatibilidade dos RPCs antigos. Simular anon, authenticated comum, admin de salão, admin geral inativo/ativo e service role; manter a RLS existente. Produção fica para a tarefa 7. Caso não haja banco isolado disponível, registrar o bloqueio da validação em vez de testar permissões por mutações nas empresas reais.

### Task 3: Criação de empresa com prévia

**Files:** criar `features/establishment-theme/components/identity-fields.tsx`; alterar `features/admin/schemas/create-salon.schema.ts`, `features/admin/actions/create-salon.ts`, `app/admin/empresas/nova/page.tsx`.

**Interfaces:** `IdentityFields({businessType: BusinessType, visualTheme: VisualTheme, onBusinessTypeChange: (type: BusinessType) => void, onVisualThemeChange: (theme: VisualTheme) => void, disabled?: boolean})`; inputs enviados: `business_type`, `visual_theme`. Schema valida enums; apenas campos ausentes recebem default `salon`. Normalizar `FormData.get(...) === null` para `undefined` antes do schema. Strings vazias e enums desconhecidos são rejeitados, sem coerção para Salão.

- [ ] Criar seletores acessíveis de tipo e tema, com amostras e prévia de cartão/botão; seleção identificada por texto e estado do controle.
- [ ] Na criação, controlar os valores: trocar tipo sugere tema enquanto o usuário não escolher um tema explicitamente; escolha explícita prevalece. Incluir nomes dos campos no FormData.
- [ ] Usar o novo RPC na ação com os seis parâmetros, preservando verificação de administrador geral. Se o RPC falhar, remover o usuário Auth criado e verificar tanto o `error` retornado por `deleteUser` quanto exceções. Registrar falha de compensação sem senhas ou tokens e evitar mensagem que incentive repetir cegamente uma criação parcial. Manter o tratamento explícito já existente de empresa criada com falha posterior no seed de módulos.
- [ ] Ajustar nomenclatura de nome da empresa e e-mail; não exibir detalhes técnicos no formulário.
- [ ] Validar tipos e formulário renderizado nos três breakpoints; conferir combinações Salão/Barbearia/Ambos e escolha manual.

### Task 4: Edição da identidade

**Files:** criar `features/admin/schemas/update-salon-identity.schema.ts`, `features/admin/actions/update-salon-identity.ts`, `features/admin/components/salon-identity-form.tsx`; alterar `features/admin/server/get-salon-detail.ts`, `app/admin/empresas/[id]/page.tsx`.

**Interfaces:** `UpdateSalonIdentityInput = {salonId: string, business_type: BusinessType, visual_theme: VisualTheme}`; `updateSalonIdentity(input): Promise<AdminActionResult<'VALIDATION_ERROR' | 'UNAUTHORIZED' | 'DB_ERROR'>>`; `SalonDetail` ganha os dois campos tipados.

- [ ] Validar UUID e enums no schema. Ação exige administrador geral e confirma retorno de exatamente uma linha com `.select('id').single()`.
- [ ] Reutilizar `IdentityFields`; mudar tipo na edição não muda o tema automaticamente. Exibir estado pendente e mensagem de sucesso/falha.
- [ ] Invalidar `/admin/empresas`, `/admin/empresas/${salonId}`, `/(dashboard)` com tipo `layout`, `/mobile/(app)` com tipo `layout`, `/agendar/${salonId}` e `/api/public/salon/${salonId}`. Os layouts compartilhados são invalidados por padrão de rota, pois não contêm ID na URL; a consulta continua isolada por empresa. No formulário, atualizar o estado salvo apenas após sucesso e preservar a seleção em caso de falha.
- [ ] Conferir retorno de erro sem linha e tentativa sem autorização; conferir que a prévia não muda a paleta do painel geral.

### Task 5: Resolução nas três superfícies

**Files:** criar `features/establishment-theme/server/get-establishment-theme.ts` e `features/establishment-theme/components/theme-refresh.tsx`; alterar `app/(dashboard)/layout.tsx`, `app/mobile/(app)/layout.tsx`, `app/agendar/[salonId]/page.tsx`, `features/booking/types.ts`, `app/mobile/layout.tsx`, `app/admin/layout.tsx`, `app/(auth)/layout.tsx` e `app/mobile/(auth)/layout.tsx`; revisar `app/api/public/salon/[salonId]/route.ts` e `features/booking/hooks/use-public-salon.ts`.

**Interfaces:** `getEstablishmentTheme(salonId: string): Promise<VisualTheme>` com import `server-only`, leitura no servidor por ID explícito e fallback. Registrar erro técnico de consulta sem informações sensíveis; não esconder indisponibilidade do banco como configuração válida. Não manter cache global sem chave da empresa. `PublicSalonResponse.salon` ganha `business_type` e `visual_theme` tipados.

- [ ] Carregar a configuração pelo ID da sessão autenticada; no painel aproveitar a consulta existente de `salons` em vez de duplicar chamada.
- [ ] Envolver cada superfície em `ThemeBoundary` e montar um sincronizador de documento por página. Agendamento deriva dos dados públicos já carregados no servidor; se houver refetch do hook, atualizar também o tema consumido pelo boundary. A prévia da criação/edição usa somente `ThemeBoundary`.
- [ ] Mover o fundo da região móvel autenticada para dentro do escopo renderizado no servidor, evitando faixa creme do layout pai em uma barbearia. Conferir cabeçalho, barra inferior, modais, notificações e cor da barra do navegador; manifesto/ícones de instalação continuam institucionais. Corrigir a configuração móvel de viewport para permitir zoom acessível.
- [ ] Implementar `ThemeRefresh` dentro dos layouts autenticados: observar mudança de pathname e retorno de aba oculta para visível, chamar `router.refresh()` com deduplicação, sem recarregar a página nem perder formulários. Não disparar refresh em loop na montagem/re-render. Assim, navegação ou recarga obtém o tema novo sem exigir login. Agendamento público verifica o tema no novo carregamento; não prometer atualização instantânea de outra aba imóvel. Validar empresa → admin geral → outra empresa, inclusive navegação rápida.

### Task 6: Cores dos componentes e linguagem

**Files:** alterar `components/lumy/logo.tsx`, `components/lumy/dashboard-shell.tsx`, `components/mobile/`, `app/(dashboard)/`, `app/mobile/(app)/`, `app/agendar/[salonId]/booking-wizard.tsx`, `features/booking/components/` e os componentes em `features/*/components/` encontrados no inventário, incluindo gráficos. Registrar a lista exata de arquivos antes das substituições; os 42 arquivos identificados são um ponto de partida, não uma lista exaustiva.

**Interfaces:** componentes consomem tokens da tarefa 1; nenhum recebe CSS arbitrário do banco.

- [ ] Inventariar cores fixas da identidade com `rg`, incluindo variantes de maiúsculas, hover, opacidade, SVG, valores inline e gráficos.
- [ ] Migrar cada cor de identidade para papel semântico; preservar cores de estados de negócio. Marca SVG usa variáveis CSS, mantendo forma e wordmark.
- [ ] Ajustar terminologia compartilhada no cadastro, perfil e operação; revisar metadata para incluir salões e barbearias.
- [ ] Conferir que o tema Salão conserva a aparência atual e que a paleta de Barbearia alcança agenda, comandas, ganhos, formulários, modais e agendamento.

### Matriz mínima de verificação

| Caso | Evidência esperada | Tarefa responsável |
|---|---|---|
| Criação com campos ausentes, vazios e desconhecidos | Ausentes usam Salão; demais inválidos rejeitados antes de criar Auth | 3 |
| Barbearia com escolha manual Salão; troca de tipo na edição | Tema explícito preservado | 3 e 4 |
| RPC falha depois de criar empresa/perfil | Transação reverte ambos; compensação Auth verificada | 2 e 3 |
| Data API por admin comum e tentativa em outra empresa | Mudança de identidade negada; edição comum autorizada continua funcionando | 2 |
| Admin geral inativo, ativo e service role | Inativo negado; ativo/service role permitidos conforme RLS/ação | 2 e 4 |
| Salvar ID inexistente | Ação retorna DB_ERROR e formulário preserva seleção | 4 |
| Duas prévias na mesma página; modal/toast aberto | Cada prévia isolada; documento e portais mantêm tema da página | 1 e 5 |
| Navegação rápida e Strict Mode | Sem restauração tardia do tema anterior | 1 e 5 |
| Tema alterado em outra sessão | Recarregar/navegar/retomar aba autenticada obtém novo tema sem login | 5 |
| Tema Salão e payload público antigo | Aparência preservada; preços continuam em reais e demais campos inalterados | 2 e 6 |

Usar fixtures e mocks para falhas do Auth e ações, banco isolado para permissões e navegador para comportamento visual. TypeScript/lint não substituem essas verificações. Registrar resultado real de cada caso; não marcar testes de autenticação como aprovados usando apenas uma prévia estática.

### Task 7: Validação integrada e entrega

**Files:** verificar todos os arquivos modificados e registrar resultados neste plano.

- [x] Executar `git diff --check`, TypeScript e ESLint nos arquivos alterados; corrigir erros introduzidos.
- [ ] Validar ambos os temas em navegador a 320, 768 e 1024px: sem overflow; alvos >=44x44; foco visível; menu acessível; tabelas em cards quando aplicável.
- [ ] Abrir portais e conferir cores efetivas; conferir limpeza ao navegar e isolamento entre empresas.
- [ ] Depois de concluir a matriz em ambiente isolado, consultar novamente o schema remoto para detectar mudanças concorrentes. Aplicar somente a migração desta feature no Lumy em uma transação, com timeouts de lock/statement e registro único no histórico; não executar todas as migrações pendentes por `db push` sem conferir. Fazer apenas consultas de confirmação em produção: colunas, defaults, grants, histórico e empresas existentes com `salon`.
- [ ] Publicar código somente após confirmação da migração. Se o código precisar ser revertido, conservar as colunas e RPC novo aditivos para compatibilidade; não remover dados de identidade. Apresentar resultado e limitações materiais. Commit, merge e push da implementação somente quando autorizados; a migração deve preceder a publicação.

#### Resultado de validação (2026-10-02)

- `git diff --check main...HEAD`: passou.
- `npx tsc --noEmit --incremental false`: passou.
- ESLint nos TS/TSX modificados: zero erros; um aviso preexistente em `app/mobile/(app)/ganhos/_components/period-filter.tsx` (`searchParams` não utilizado).
- Revisão estática independente por tarefa e revisão integrada final: ACCEPT, após correções nas proteções do perfil privilegiado, compensação de Auth em respostas RPC ambíguas e recibo sem identidade do salão.
- Navegador: não validado nos breakpoints 320/768/1024, portais ou menus. A worktree não contém `NEXT_PUBLIC_SUPABASE_URL`; a tentativa de iniciar a página retornou HTTP 500 no middleware antes da renderização da feature. Não contar a página de erro como validação responsiva.
- Banco isolado: não validado. Docker, Podman e PostgreSQL local não estão disponíveis; não foram adicionados testes automatizados. O SQL recebeu revisão estática, mas não compilação/execução em banco nem matriz de permissões.
- Pré-checagem somente leitura no projeto Supabase vinculado observou `business_type_column=0`, `visual_theme_column=0` e `migration_record=0` para a versão `20261002201619`, sem schema ou triggers de destino concorrentes.
- Por instrução explícita do usuário, a migração foi aplicada diretamente em produção antes da matriz isolada. O arquivo exato foi executado via `supabase db query --linked --file` em uma transação com `lock_timeout=5s` e `statement_timeout=90s`; a linha `20261002201619 / establishment_themes` foi inserida no histórico na mesma transação. O comando terminou com código 0.
- Pós-checagem somente leitura: uma linha no histórico; duas colunas NOT NULL com default `salon`; ambas as constraints e triggers presentes; RPC de cadastro existe e EXECUTE é negado a `anon`/`authenticated` e permitido a `service_role`; RPC pública mantém EXECUTE para `authenticated`/`service_role`; RPC pública contém ambas as chaves. As três empresas existentes estão em `salon/salon`. O schema isolado e a matriz de permissões continuam sem validação.
- A publicação do código continua pendente, pois não foi autorizado merge/push. Navegador segue sem validação; merge e push não foram realizados.
