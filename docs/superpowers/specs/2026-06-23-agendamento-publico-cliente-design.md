# Design — Página pública de agendamento (cliente) · Peça A

**Data:** 2026-06-23
**Branch:** `agendamento`
**Origem do mockup:** Claude Design `Agendamento.html` (projeto `b2a833aa-ef9c-44d6-8bbb-d67998212ae0`)

## Contexto

Lumy é SaaS multi-tenant (tenant = `salon_id`) para salões de beleza. Hoje o
agendamento é interno (staff/recepção logada cria via `/api/appointments`, que
exige auth + role `admin|receptionist|professional`). Não existe agendamento
feito pelo próprio cliente.

Este design cobre **somente a Peça A**: a página pública onde o cliente final
agenda sozinho, sem login, via link compartilhável. Duas peças seguintes ficam
para specs próprias:

- **Peça B** — notificação ao salão de nova solicitação (não há infra de
  notificação no app hoje; só toasts `sonner`). Provável caminho: solicitações
  `Pendente` aparecem na agenda/recepção com badge + contagem.
- **Peça C** — fluxo staff de confirmação + botão WhatsApp→cliente (a rota
  `app/api/appointments/[id]/confirm` já existe; falta o botão `wa.me` com
  mensagem pré-preenchida na UI staff).

## Estado atual do banco (apurado)

- RLS **ligado** em todas as tabelas relevantes.
- `services`, `employees`, `customers`, `appointments` têm **0 policies** → RLS
  nega tudo para `anon`/`authenticated`. Só `service_role` (bypassa RLS) acessa.
- Conclusão: o app inteiro hoje roda em `service_role` + filtro manual de
  `salon_id` no código TS. A única barreira cross-tenant atual é disciplina no
  código — aceitável para superfície autenticada, **insuficiente para superfície
  pública**.
- `salons` tem 2 policies (revisar antes da implementação).
- `anon` tem grants amplos de DML nessas tabelas (default Supabase), mas RLS sem
  policy bloqueia. Ainda assim, esses grants serão **apertados** (ver Segurança).

## Decisões tomadas (brainstorming)

| Tema | Decisão |
|------|---------|
| Público-alvo | Link público, cliente final, sem login |
| Identificação do salão | UUID no path (`/agendar/[salonId]`), sem migração |
| Status na criação | `Pendente` (salão aprova depois) |
| Escolha de profissional | Lista + opção "Sem preferência" |
| Passo 1 | Telefone primeiro (máscara WhatsApp BR); lookup por número |
| Cliente achado | Nome pré-preenchido **editável**; cliente novo digita nome |
| Renome de cliente existente | POST **não renomeia** cadastro; usa `customer_id` existente |
| **Modelo de acesso a dados** | **C — funções RPC `security definer`; anon só executa** |
| **Bot protection** | **Cloudflare Turnstile, verificado no servidor no POST** |
| **customer-lookup** | Retorna nome completo; mitigado por rate-limit + Turnstile |
| Notificação/WhatsApp | Fora da Peça A (Peças B/C) |

## Arquitetura

Página pública, sem auth, fora do app autenticado.

- Rota: `app/agendar/[salonId]/page.tsx` (server component valida o salão via RPC
  e faz SSR dos dados iniciais) + `booking-wizard.tsx` (client component com o
  estado dos 5 passos).
- **Modelo de segurança C (ajustado):** todo acesso a dados público passa por
  **funções Postgres `security definer`** (`public_*`), que encapsulam whitelist
  de colunas e escopo por `salon_id`. O role `anon` tem o acesso direto às
  tabelas **revogado** e **NÃO** recebe `EXECUTE` nas funções — caso recebesse,
  o anon poderia chamá-las direto via PostgREST (`/rest/v1/rpc/*`) com a chave
  pública, furando o gate (Turnstile + rate-limit). `EXECUTE` é concedido apenas
  ao `service_role`.
- As rotas Next.js em `app/api/public/*` são o **único gate**: validam input
  (zod), aplicam rate-limit e Turnstile, e então chamam a RPC via
  `createServiceRoleClient` (chave server-only). Não montam SQL nem tocam
  tabelas diretamente. A lógica/whitelist fica nas RPCs testadas.
- Feature nova `features/booking/`, isolada de `features/appointments` (staff).

Tokens do design system (já batem com `lumy-tokens.css` do mockup): Plum
`#6F2D5C`, Rose `#E96A8D`, Cream `#FAF7F5`, fonte Inter.

## Funções RPC (`security definer`)

Todas: owned by `postgres`, `security definer`, `set search_path = public, pg_temp`,
validam input internamente (defesa em profundidade) e **escopam toda query por
`p_salon`**. `revoke all on function ... from public; grant execute ... to anon`.

1. **`public_get_salon(p_salon uuid)` → json**
   `{ salon:{id,name}, services:[...], professionals:[...] }`. Só serviços
   `active=true` e `deleted_at is null`; campos whitelisted (sem dados internos).
   Erro/`null` se salão inativo.
2. **`public_lookup_customer(p_salon uuid, p_phone text)` → json**
   `{ found, name }`. Match exato por `(salon_id, phone normalizado)`.
3. **`public_get_availability(p_salon uuid, p_service bigint, p_employee bigint, p_date date)` → json**
   Slots reais pela duração do serviço. `p_employee = -1` ("sem preferência")
   agrega slots de todos profissionais, cada slot com o profissional livre.
4. **`public_create_booking(p_salon uuid, p_name text, p_phone text, p_service bigint, p_employee bigint, p_start timestamptz)` → json**
   Match/cria customer (sem renomear existente); aloca profissional livre se
   "sem preferência"; revalida conflito; insere `status='Pendente'`. `raise`
   mapeado para 409 em conflito.

## Estrutura de arquivos

```
app/agendar/[salonId]/
  page.tsx                    # server: valida salão (RPC), 404 se inativo, SSR
  booking-wizard.tsx          # client: estado dos 5 passos
app/api/public/
  salon/[salonId]/route.ts    # GET  -> public_get_salon
  customer-lookup/route.ts    # GET  -> public_lookup_customer (rate-limit)
  availability/route.ts       # GET  -> public_get_availability
  appointments/route.ts       # POST -> Turnstile + rate-limit + public_create_booking
features/booking/
  types.ts
  components/
    step-bar.tsx
    step-customer.tsx
    step-service.tsx
    step-professional-datetime.tsx
    step-review.tsx
    step-success.tsx
    turnstile-widget.tsx
  hooks/
    use-public-salon.ts
    use-customer-lookup.ts
    use-public-availability.ts
    use-create-public-booking.ts
supabase/migrations/
  <ts>_public_booking_rpcs.sql   # funções + grants + revokes
```

## Fluxo de dados (5 passos)

1. **page.tsx** chama `public_get_salon` → 404 / tela "Salão não encontrado" se
   inexistente ou inativo.
2. **Passo 1 — Cliente (telefone primeiro):**
   - Campo único: telefone celular com máscara BR WhatsApp `(11) 9XXXX-XXXX`.
   - Número válido → `GET /api/public/customer-lookup`.
   - **Existe:** pré-preenche o nome (editável); "Próximo" libera.
   - **Não existe:** revela campo nome (obrigatório) para seguir.
3. **Passo 2 — Serviço:** cards dos serviços `active=true` (nome, preço,
   `promotional_price`, duração, descrição, categoria).
4. **Passo 3 — Profissional + data + hora:** profissionais + "Sem preferência".
   Ao escolher data → `GET /api/public/availability` com a duração do serviço.
5. **Passo 4 — Revisão:** cliente, serviço, profissional, data, hora, duração,
   valor.
6. **Passo 5 — Sucesso:** resolve Turnstile → `POST` cria `Pendente` →
   "Solicitação enviada ao salão {nome}. Você receberá a confirmação em breve."

## Contratos das rotas Next.js (proxy fino)

Toda rota: valida input com zod, `salon_id` vem **da URL** (UUID), chama a RPC.

- **GET `/api/public/salon/[salonId]`** → 200 dados do salão / 404 inativo.
- **GET `/api/public/customer-lookup?salonId&phone`** → `{found, name?}`.
  Rate-limit por IP+telefone.
- **GET `/api/public/availability?salonId&service_id&employee_id&date`** →
  `{date, slots:[{start_time,end_time,employee_public_id}]}`.
- **POST `/api/public/appointments`** → body
  `{salonId, customer:{name,phone}, service_id, employee_id|null, start_time, turnstileToken}`.
  Verifica Turnstile (siteverify) → rate-limit → `public_create_booking`.
  200 `{public_id, status:"Pendente", start_time, salon_name}`; 409 conflito.

## Segurança (núcleo do design)

**Modelo de fronteira (C):**
- `anon`: `REVOKE ALL` direto em `salons/services/employees/customers/appointments`;
  `GRANT EXECUTE` somente nas 4 funções `public_*`. Validar que isso não quebra o
  app atual (essas tabelas já têm RLS 0-policies → anon já não lia nada).
- Funções `security definer` com `search_path` travado; nunca `select *`; cada
  query escopada por `p_salon`. PII de funcionário (`phone/email/commission_rate`)
  e qualquer dado de outros clientes **nunca** retornados.

**Validação / escopo:**
- `salon_id` sempre da URL, validado como UUID; zod em todos os inputs.
- IDs de serviço/profissional revalidados como pertencentes ao salão dentro da RPC.

**Anti-abuso:**
- Cloudflare Turnstile no POST (token verificado server-side via siteverify;
  segredo em env `TURNSTILE_SECRET_KEY`).
- Rate-limit por IP+telefone no POST e no customer-lookup (store: Vercel KV /
  Upstash — confirmar provider na fase de plano).
- Regras de negócio na criação: sem horário no passado, horizonte máximo
  (ex.: 60 dias), duração coerente, revalidação de conflito de slot server-side.

**Segredos:**
- Service role key permanece server-only. Turnstile secret server-only; site key
  é pública por design.

## Privacidade — risco conhecido (aceito)

`customer-lookup` retorna nome completo dado um telefone exato → permite
enumeração e vazamento de PII. Mitigação adotada: match exato (sem parcial) +
rate-limit + Turnstile no fluxo. Risco aceito pelo dono do produto em troca da
melhor UX (pré-preenchimento do nome).

## Tratamento de erros

- Salão inválido/inativo → tela "Salão não encontrado".
- Slot tomado (409) → volta ao Passo 3, recarrega slots, toast.
- Telefone inválido → erro inline.
- Turnstile falho → bloqueia POST com mensagem.
- Falha de rede → opção de retry.

## Responsividade (gate obrigatório)

Mockup já é mobile-first (header sticky, bottom sheets, slot-grid responsivo).
Validar: 320 / 768 / 1024px, touch ≥ 44×44px, sem overflow horizontal, slots em
grid adaptativo. Aplicar `lumy-design-system/project/RESPONSIVIDADE.md`.

## Testes

**Banco / RPC (pgTAP ou SQL de integração)**
- `public_get_salon`: salão inativo → erro; campos whitelisted; sem dado interno.
- isolamento cross-tenant: id de serviço/profissional de outro salão é rejeitado.
- `public_lookup_customer`: achado vs não achado; match exato.
- `public_create_booking`: cria `Pendente`; match cliente existente (sem renome)
  vs cria novo; "sem preferência" aloca profissional livre; conflito → erro/409.
- grants: `anon` não consegue SELECT/INSERT direto nas tabelas; só EXECUTE nas
  funções.

**API (rotas)**
- Turnstile inválido → 403; rate-limit → 429; zod inválido → 400.
- `salonId` de outro tenant no body é ignorado (sempre o da URL).

**UI**
- navegação entre passos + barra de progresso.
- Passo 1: telefone primeiro, máscara, lookup achado/não achado, nome condicional.
- validações (telefone, nome obrigatório quando novo); fluxo feliz ponta a ponta.

## Fora de escopo (Peça A)

- Notificação ao salão (Peça B).
- Confirmação staff + botão WhatsApp→cliente (Peça C).
- Slug amigável de salão (futuro; hoje UUID no path).

## Follow-ups conhecidos (pós code review, adiados)

- **Horário comercial fixo (09:00–18:00 BRT, 7 dias incl. fins de semana):** ignora
  jornada por salão/profissional e dias fechados. Aceito na Peça A.
- **Edge de timezone na UI:** `next7Days()` deriva data em UTC enquanto os labels de
  horário usam TZ do browser; pode divergir perto da meia-noite/fora do BRT.
- **Turnstile sem reset on expiry:** token expira (~5 min) e só aparece como erro
  genérico no envio; falta `expired-callback`.
- **"Sem preferência":** a UI resolve o profissional livre no momento do clique no
  horário e mostra o nome na revisão (comportamento aceito; o caminho `-1` da RPC
  continua como fallback/uso por API).
- **rate-limit in-memory:** por instância (serverless); trocar por Upstash/Vercel KV
  em produção. Turnstile é a defesa primária no POST.
