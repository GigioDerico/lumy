# Implementation Plan: Padrão de Popup de Detalhes e Edição nas Listas

**Branch**: `031-appointment-popup-edit` | **Date**: 2026-04-23 | **Spec**: [spec.md](spec.md)  
**Input**: Feature specification from `/specs/031-appointment-popup-edit/spec.md`

## Summary

Padronizar o comportamento de clique em linha para abrir popup de detalhes com edição inline em quatro listas do dashboard (`clientes`, `funcionarios`, `services`, `agendamentos`). O fluxo deve ser consistente: abrir detalhes, alternar para edição no mesmo popup, salvar com refetch da lista e fechamento do popup, cancelar descartando rascunho, e confirmar descarte ao fechar com alterações pendentes. A implementação reutilizará hooks e endpoints já existentes de update por módulo, sem criação de novos contratos de backend para esta feature.

## Technical Context

**Language/Version**: TypeScript 5.x (strict), Next.js 16.2.4 App Router, React 19.2.4  
**Primary Dependencies**: @tanstack/react-query, zod, react-hook-form, shadcn/ui (Radix), lucide-react  
**Storage**: Supabase Postgres (schema existente; sem migration para esta feature)  
**Testing**: `npm run build` + validação manual de fluxos UI listados no quickstart  
**Target Platform**: Web dashboard (rotas App Router em `app/(dashboard)/*`)  
**Project Type**: Aplicação web SaaS multi-tenant (frontend + APIs Next.js)  
**Performance Goals**: Abrir popup e alternar modo leitura/edição sem reload de página; atualização visível após salvar em até 1 refetch  
**Constraints**: Aplicar somente nas listas com edição já existente (`clientes`, `funcionarios`, `services`, `agendamentos`); manter regras atuais de permissão/campos editáveis por módulo; sem `any` implícito  
**Scale/Scope**: Refatoração de comportamento em 4 componentes de lista + reaproveitamento de dialogs/forms já existentes

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

- [X] **Arquitetura**: Implementação em App Router com TypeScript strict, UI em shadcn e validações reaproveitando Zod/contratos atuais.
- [X] **Multi-Tenancy**: Feature não altera schema nem regras RLS; atualizações seguem endpoints já isolados por `salon_id`.
- [X] **Qualidade**: Sem tipagem frouxa; formulários de edição seguem padrão `react-hook-form` + validações existentes por módulo.
- [X] **Segurança**: Sem exposição de chaves; permissões continuam validadas no backend de cada endpoint de update.
- [X] **Segmentação**: Mudanças confinadas a `features/{customers,employees,services,appointments}` e páginas dashboard consumidoras.

## Project Structure

### Documentation (this feature)

```text
specs/031-appointment-popup-edit/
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
app/(dashboard)/
├── agenda/page.tsx                                # validar integração da lista de agendamentos
├── clientes/page.tsx                              # validar integração da lista de clientes
├── funcionarios/page.tsx                          # validar integração da lista de funcionários
└── services/page.tsx                              # validar integração da lista de serviços

features/appointments/components/
└── appointments-full-list.tsx                     # ajustar popup de detalhes + edição inline em linha clicável

features/customers/components/
├── customers-list.tsx                             # tornar linha clicável para popup padronizado
└── edit-customer-dialog.tsx                       # reutilizar campos/regras no modo edição do popup

features/employees/components/
├── employees-list.tsx                             # tornar linha clicável para popup padronizado
└── edit-employee-dialog.tsx                       # reutilizar campos/regras no modo edição do popup

features/services/components/
└── services-management.tsx                        # mover/encaixar edição para popup padronizado de linha

features/{appointments,customers,employees,services}/hooks/
└── use-*.ts                                       # reaproveitar mutações e refetch pós-salvar
```

**Structure Decision**: Web app única com foco em refatoração de interface dentro de componentes feature-first já existentes (`features/*`), sem novas rotas API nem alterações de banco.

## Phase 0: Research Output

Ver [research.md](research.md).

Decisões principais:
1. Manter uma variação única de fluxo de popup (detalhes -> editar -> salvar/cancelar) nos 4 módulos alvo.
2. Reutilizar contratos de update existentes por módulo, sem criar endpoint novo.
3. Garantir confirmação de descarte para qualquer fechamento com dirty state (X/ESC/click outside).
4. Em usuário sem permissão de edição, exibir ação desabilitada com mensagem explicativa.
5. Pós-salvar: fechar popup e executar refetch da lista do módulo.

## Phase 1: Design & Contracts

### 1) Padrão de interação da linha

Cada linha de lista alvo vira gatilho do popup de detalhes. O popup inicia em modo leitura e tem ação `Editar` para transição ao modo edição no mesmo container.

### 2) Estado de edição compartilhado por padrão (por módulo)

Para cada módulo:
1. Capturar snapshot inicial dos dados ao abrir popup.
2. Manter draft local no modo edição.
3. Detectar `dirty` comparando draft vs snapshot.
4. Em `Salvar`: chamar hook de update existente, fechar popup e refetch.
5. Em `Cancelar`: restaurar snapshot e voltar ao modo leitura sem persistir.
6. Em fechar popup com dirty: abrir confirmação de descarte.

### 3) Contratos

- [contracts/api.md](contracts/api.md): consolida endpoints já existentes usados por cada módulo no salvar do popup.
- [data-model.md](data-model.md): entidades de UI e regras de estado.
- [quickstart.md](quickstart.md): roteiro manual para validar consistência nos 4 módulos.

## Post-Design Constitution Check

- [X] Arquitetura alinhada ao stack obrigatório (Next.js App Router + TypeScript strict + shadcn + React Query).
- [X] Multi-tenancy preservada por reutilização dos endpoints já protegidos por `salon_id`.
- [X] Qualidade preservada com formulários/regras atuais de validação por módulo.
- [X] Segurança preservada sem novas superfícies sensíveis no client.
- [X] Segmentação de código mantida no padrão feature-first existente do repositório.

## Complexity Tracking

Sem violações da constitution para esta feature.
