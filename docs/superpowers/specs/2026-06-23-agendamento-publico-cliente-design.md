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
| Privacidade | Sem busca/listagem da base de clientes; só match exato por telefone |
| Notificação/WhatsApp | Fora da Peça A (Peças B/C) |

## Arquitetura

Página pública, sem auth, fora do app autenticado.

- Rota: `app/agendar/[salonId]/page.tsx` (server component valida salão e faz SSR
  dos dados iniciais) + `booking-wizard.tsx` (client component com o estado dos 5
  passos).
- API pública nova em `app/api/public/*`, usando `createServiceRoleClient`
  (bypassa RLS de forma controlada). **Sempre** fixa `salon_id` a partir da URL —
  nunca confia em id de tenant vindo do body.
- Feature nova `features/booking/`, isolada de `features/appointments` (staff).

Tokens do design system (já batem com `lumy-tokens.css` do mockup): Plum
`#6F2D5C`, Rose `#E96A8D`, Cream `#FAF7F5`, fonte Inter.

## Estrutura de arquivos

```
app/agendar/[salonId]/
  page.tsx                    # server: valida salão, 404 se inativo, SSR inicial
  booking-wizard.tsx          # client: estado dos 5 passos
app/api/public/
  salon/[salonId]/route.ts    # GET salão + serviços ativos + profissionais
  customer-lookup/route.ts    # GET match de cliente por telefone
  availability/route.ts       # GET slots
  appointments/route.ts       # POST cria Pendente
features/booking/
  types.ts
  components/
    step-bar.tsx
    step-customer.tsx
    step-service.tsx
    step-professional-datetime.tsx
    step-review.tsx
    step-success.tsx
  hooks/
    use-public-salon.ts
    use-customer-lookup.ts
    use-public-availability.ts
    use-create-public-booking.ts
```

## Fluxo de dados (5 passos)

1. **page.tsx** busca salão por UUID → 404 / tela "Salão não encontrado" se
   inexistente ou `status` inativo.
2. **Passo 1 — Cliente (telefone primeiro):**
   - Campo único: telefone celular com máscara BR WhatsApp `(11) 9XXXX-XXXX`.
   - Ao completar número válido → `GET /api/public/customer-lookup`.
   - **Existe:** pré-preenche o nome (editável); "Próximo" libera.
   - **Não existe:** revela campo nome (obrigatório) para seguir.
3. **Passo 2 — Serviço:** cards dos serviços `active = true` do salão (nome,
   preço, `promotional_price` quando houver, duração, descrição, categoria).
4. **Passo 3 — Profissional + data + hora:** lista de profissionais + opção
   "Sem preferência". Ao escolher data → `GET /api/public/availability` com a
   duração do serviço. "Sem preferência" agrega slots de todos os profissionais.
5. **Passo 4 — Revisão:** cliente, serviço, profissional, data, hora, duração,
   valor.
6. **Passo 5 — Sucesso:** `POST` cria `Pendente` → "Solicitação enviada ao salão
   {nome}. Você receberá a confirmação em breve." Sem WhatsApp nesta peça.

## Contratos de API

Todas as rotas são públicas (sem auth) e usam `createServiceRoleClient` com
`salon_id` fixado pela URL.

### GET `/api/public/salon/[salonId]`
```
200 → {
  salon: { id, name },
  services: [{ public_id, name, price, promotional_price, duration_minutes, description, category }],
  professionals: [{ public_id, name, avatar_url }]
}
404 → salão inexistente ou status inativo
```
Filtra `services.active = true` e `deleted_at is null`; profissionais com
`deleted_at is null`.

### GET `/api/public/customer-lookup?salonId&phone`
```
200 → { found: boolean, name?: string }
```
Match **exato** por `(salon_id, phone normalizado)`. Sem busca parcial.
Rate-limit agressivo (ver Segurança).

### GET `/api/public/availability?salonId&service_id&employee_id&date`
```
200 → { date, slots: [{ start_time, end_time, employee_public_id }] }
```
Reaproveita a lógica de slots de `/api/availability`. `employee_id=any` →
agrega slots de todos os profissionais; cada slot carrega qual profissional fica
livre naquele horário.

### POST `/api/public/appointments`
```
body → { salonId, customer: { name, phone }, service_id, employee_id | null, start_time }
200  → { public_id, status: "Pendente", start_time, salon_name }
409  → conflito (slot tomado entre a leitura e o POST)
```
Passos do handler:
1. Normaliza telefone (só dígitos, formato canônico).
2. Match `customer` por `(salon_id, phone)`; se não existe, cria. Se existe,
   **mantém o cadastro** (não renomeia) e usa o `customer_id` existente.
3. Se `employee_id = null` ("sem preferência"): aloca 1 profissional livre no
   horário.
4. Revalida o slot server-side (pode ter sido tomado) → 409 se conflitar.
5. Cria appointment com `status = "Pendente"`.

## Segurança / anti-spam

- Rate-limit por IP + telefone no `POST` (ex.: 5/hora) e no `customer-lookup`
  (mitiga enumeração de telefones → vazamento de nomes).
- Validação de telefone BR (celular com 9º dígito).
- Service role **sempre** com `salon_id` da URL; nenhum id de tenant aceito do
  body. Sem listagem da base de clientes em nenhum endpoint.

## Privacidade — risco conhecido

`customer-lookup` retorna o nome dado um telefone exato. Permite enumeração
(chutar números → descobrir nomes). Mitigação: rate-limit + match exato (sem
parcial). Risco considerado baixo/aceitável para o contexto de salão.

## Tratamento de erros

- Salão inválido/inativo → tela "Salão não encontrado".
- Slot tomado (409) → volta ao Passo 3, recarrega slots, toast informando.
- Telefone inválido → erro inline.
- Falha de rede → opção de retry.

## Responsividade (gate obrigatório)

Mockup já é mobile-first (header sticky, bottom sheets, slot-grid responsivo).
Validar: 320 / 768 / 1024px, touch ≥ 44×44px, sem overflow horizontal, slots em
grid adaptativo, cards no lugar de tabelas no mobile quando aplicável. Aplicar
`lumy-design-system/project/RESPONSIVIDADE.md`.

## Testes

**API**
- salão inexistente / inativo → 404
- criação cria `Pendente`
- customer-lookup: achado vs não achado; match exato
- POST: match cliente existente (sem renome) vs cria novo
- "sem preferência" aloca profissional livre
- conflito de slot → 409
- isolamento cross-tenant (id de outro salão no body é ignorado)

**UI**
- navegação entre passos e barra de progresso
- Passo 1: telefone primeiro, máscara, lookup achado/não achado, nome
  condicional
- validações (telefone, nome obrigatório quando novo)
- fluxo feliz ponta a ponta até tela de sucesso

## Fora de escopo (Peça A)

- Notificação ao salão (Peça B)
- Confirmação staff + botão WhatsApp→cliente (Peça C)
- Slug amigável de salão (futuro; hoje UUID no path)
