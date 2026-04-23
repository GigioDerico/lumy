# Implementation Plan: Visualização de Agenda em Lista e Calendário

**Branch**: `032-appointments-calendar-view` | **Date**: 2026-04-23 | **Spec**: [spec.md](spec.md)  
**Input**: Feature specification from `/specs/032-appointments-calendar-view/spec.md`

## Summary

Implementar na tela de agenda a alternância entre `Lista` e `Calendário`, com visualizações `Mês`, `Semana` e `Dia`, preservando filtros e período em foco. O calendário exibirá todos os agendamentos não deletados (incluindo cancelados) com diferenciação visual por status, semana iniciando na segunda-feira e renderização de data/hora no timezone fixo `America/Sao_Paulo`. Para suportar período amplo (semana/mês) sem quebrar a listagem atual, será criado endpoint dedicado de calendário com filtro por intervalo.

## Technical Context

**Language/Version**: TypeScript 5.x (strict), Next.js 16.2.4 App Router, React 19.2.4  
**Primary Dependencies**: @tanstack/react-query, zod, lucide-react, shadcn/ui, date-fns  
**Storage**: Supabase Postgres (schema existente; sem migration para esta feature)  
**Testing**: `npm run build` + validação manual orientada por `quickstart.md`  
**Target Platform**: Web dashboard (`app/(dashboard)/agenda`)  
**Project Type**: Aplicação web SaaS multi-tenant (frontend + route handlers)  
**Performance Goals**: Troca de visão (`Lista`/`Calendário` e `Mês`/`Semana`/`Dia`) sem reload da página; atualização de período com resposta perceptível em até ~2s para volumes normais do salão  
**Constraints**: Calendário não inicia criação por clique em célula vazia; timezone fixo `America/Sao_Paulo`; início da semana na segunda-feira; manter consistência com detalhes/edição já existentes; sem `any` implícito  
**Scale/Scope**: 1 nova rota API de leitura por intervalo + ajustes em componentes/hooks/tipos do módulo `appointments`

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

- [X] **Arquitetura**: Implementação em Next.js App Router + TypeScript strict + React Query + Zod, mantendo stack obrigatório.
- [X] **Multi-Tenancy**: Nova leitura de calendário continuará filtrando por `salon_id` e `deleted_at IS NULL`; sem relaxar isolamento de tenant.
- [X] **Qualidade**: Sem tipagem frouxa; datas tratadas em UTC no banco e exibidas com timezone de operação; sem mutações de dinheiro nesta feature.
- [X] **Segurança**: Apenas leitura autenticada via sessão; nenhuma chave sensível no client; sem nova mutação financeira.
- [X] **Segmentação**: Mudanças confinadas a `features/appointments` e `app/api/appointments/*`, preservando organização feature-first já usada no projeto.

## Project Structure

### Documentation (this feature)

```text
specs/032-appointments-calendar-view/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   └── api.md
└── tasks.md               # gerado por /speckit-tasks
```

### Source Code

```text
app/api/appointments/
├── route.ts                                      # MANTER listagem atual (lista)
└── calendar/
    └── route.ts                                  # CRIAR: GET por intervalo para calendário

app/(dashboard)/agenda/
└── page.tsx                                      # validar integração da feature

features/appointments/
├── types.ts                                      # MODIFICAR: tipos de calendário e preferência de visualização
├── hooks/
│   ├── use-appointments.ts                       # MANTER para visão lista
│   └── use-appointments-calendar.ts              # CRIAR: query por intervalo
└── components/
    ├── appointments-full-list.tsx                # MODIFICAR: toggle Lista/Calendário + toolbar unificada
    ├── appointments-calendar-view.tsx            # CRIAR: renderização mês/semana/dia
    └── appointment-details-content.tsx           # REUTILIZAR para abrir detalhes a partir do calendário

lib/
└── (opcional) date helpers reutilizáveis         # CRIAR somente se necessário para evitar duplicação de cálculo de período
```

**Structure Decision**: manter a listagem atual intacta e introduzir uma rota de leitura dedicada para calendário por intervalo, com UI encapsulada no módulo `features/appointments` para evitar acoplamento cross-feature.

## Phase 0: Research Output

Ver [research.md](research.md).

Decisões principais:
1. Criar endpoint dedicado `GET /api/appointments/calendar` para range (`range_start`, `range_end`) e não degradar contrato da lista paginada atual.
2. Persistir preferências de visualização (`Lista`/`Calendário` e granularidade `Mês`/`Semana`/`Dia`) no client para restaurar contexto do usuário.
3. Usar timezone fixo `America/Sao_Paulo` para cálculo de período e formatação visual, evitando divergência por timezone de dispositivo.
4. Exibir todos os status não deletados no calendário, com estilo visual por status (incluindo `Cancelado`).
5. Reutilizar o mesmo popup de detalhes/edição já implementado na lista ao clicar em item do calendário.

## Phase 1: Design & Contracts

### 1) Backend de leitura para calendário

- Criar `app/api/appointments/calendar/route.ts`.
- Autenticação e autorização alinhadas à lista atual (`admin`, `receptionist`, `professional`).
- Filtros principais:
  - `range_start` e `range_end` (formato `YYYY-MM-DD`, obrigatórios)
  - `status` opcional
  - `employee_id` opcional (sobrescrito para profissional pelo próprio funcionário)
  - `customer_id` opcional
- Resposta sem paginação para o intervalo solicitado, com `total` e `appointments`.

### 2) Camada de dados client-side

- Criar hook `useAppointmentsCalendar` com React Query.
- Query key contendo intervalo, filtros e granularidade.
- Consumo de `GET /api/appointments/calendar`.

### 3) UI de Agenda (Lista/Calendário)

- `appointments-full-list.tsx` passa a controlar:
  - modo de visualização: `list | calendar`
  - granularidade do calendário: `month | week | day`
  - período em foco e navegação (`anterior`, `hoje`, `próximo`)
- `appointments-calendar-view.tsx` renderiza grade/lista temporal por granularidade.
- Clique em item do calendário abre o mesmo fluxo de detalhes/edição já existente.
- Clique em célula vazia não dispara criação (fora de escopo).

### 4) Artefatos desta fase

- [contracts/api.md](contracts/api.md)
- [data-model.md](data-model.md)
- [quickstart.md](quickstart.md)

## Post-Design Constitution Check

- [X] Arquitetura segue App Router, TypeScript strict, React Query e Zod.
- [X] Isolamento multi-tenant preservado por `salon_id` em todas as queries do calendário.
- [X] Sem mudança de schema; sem introdução de serviço externo.
- [X] Segurança mantida com autenticação server-side e sem exposição de segredo no client.
- [X] Segmentação de código mantida no módulo `features/appointments` + rota API do mesmo domínio.

## Complexity Tracking

Sem violações da constitution para esta feature.
