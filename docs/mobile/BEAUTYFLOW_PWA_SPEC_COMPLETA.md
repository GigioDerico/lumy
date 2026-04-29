# 📱 BEAUTYFLOW APP - ESPECIFICAÇÃO COMPLETA (PWA)

**Projeto:** BeautyFlow SaaS - App Web Progressivo para Funcionárias  
**Versão:** 1.0 MVP  
**Data:** 19 de Abril de 2026  
**Formato:** PWA (Progressive Web App) - React + TypeScript  
**Plataforma:** Web (iOS/Android via browser)  
**Escopo:** 1 App = Comanda + Staff (2 módulos integrados)

---

## 📋 ÍNDICE

1. [Visão Geral](#visão-geral)
2. [Arquitetura Técnica](#arquitetura-técnica)
3. [Estrutura do Projeto](#estrutura-do-projeto)
4. [Personas & Fluxos](#personas--fluxos)
5. [Telas & Funcionalidades](#telas--funcionalidades)
6. [API Endpoints](#api-endpoints)
7. [Redux Store Design](#redux-store-design)
8. [TypeScript Interfaces](#typescript-interfaces)
9. [Componentes Reutilizáveis](#componentes-reutilizáveis)
10. [Design System](#design-system)
11. [PWA Features](#pwa-features)
12. [Fluxos Críticos](#fluxos-críticos)
13. [Roadmap de Implementação](#roadmap-de-implementação)
14. [Checklist de Desenvolvimento](#checklist-de-desenvolvimento)

---

## Visão Geral

### O Que É

**BeautyFlow App** é uma **Progressive Web App (PWA)** que funciona em qualquer navegador (desktop, tablet, smartphone) e oferece experiência próxima a um app nativo.

Duas funcionárias de um salão usam a mesma app com 2 módulos distintos:

1. **Módulo COMANDA** - Lançar serviços realizados em tempo real
2. **Módulo STAFF** - Visualizar agenda, ganhos e solicitar vales

### Objetivos

✅ **Agilidade Operacional** - Lançar serviço em 3 cliques  
✅ **Transparência** - Ver ganhos instantaneamente  
✅ **Mobilidade** - Funciona em qualquer dispositivo  
✅ **Offline-First** - Funciona sem internet  
✅ **Custo Baixo** - Uma app, não 3. PWA, não nativa  
✅ **Deploy Rápido** - Sem app store, deploy em minutos  

### Público-Alvo

👩‍💼 **Funcionárias do salão** (cabeleireiras, esteticistas, manicures)  
Todas usam o MESMO app, mas veem módulos diferentes baseado em permissões.

---

## Arquitetura Técnica

### Stack Escolhido

```yaml
Frontend:
  Framework: React 18+
  Language: TypeScript 5.0+
  Build Tool: Vite
  State: Redux Toolkit
  HTTP: Axios
  Router: React Router v6
  UI Components: Shadcn/ui ou Headless UI
  Icons: Lucide React ou Heroicons
  Forms: React Hook Form + Zod
  Offline: Workbox + IndexedDB
  Styling: Tailwind CSS

Backend:
  Runtime: Node.js 18+
  Framework: Express.js
  Database: PostgreSQL
  Auth: JWT (Access + Refresh tokens)
  
Deployment (PWA):
  Hosting: Vercel / Netlify / Firebase
  Service Worker: Workbox
  Manifest: PWA manifest.json
  HTTPS: Obrigatório
  
Development:
  Version Control: Git
  Package Manager: npm/yarn/pnpm
  Testing: Vitest + React Testing Library
  Linting: ESLint + Prettier
  CI/CD: GitHub Actions
```

### Por Que PWA?

| Aspecto | PWA | App Nativa |
|---------|-----|-----------|
| **Deploy** | Minutos | 1-2 dias (app store) |
| **Custo** | Baixo | Médio |
| **Manutenção** | Uma code base | 2 code bases (iOS/Android) |
| **Users** | Todos com navegador | App store only |
| **Offline** | Sim (IndexedDB) | Sim (nativo) |
| **Push Notifications** | Sim | Sim |
| **Acesso Câmera** | Limitado | Completo |

**Conclusão:** PWA é ideal para MVP. Se precisar mais recursos nativos depois, migra.

---

## Estrutura do Projeto

### Folder Structure

```
beautyflow-app/
│
├── public/
│   ├── manifest.json           # PWA manifest
│   ├── icon-192x192.png        # App icon (vários tamanhos)
│   ├── icon-512x512.png
│   ├── favicon.ico
│   └── apple-touch-icon.png
│
├── src/
│   ├── main.tsx                # Entry point
│   ├── App.tsx                 # Root component
│   ├── index.css               # Global styles
│   │
│   ├── pages/
│   │   ├── (auth)/
│   │   │   ├── Login.tsx
│   │   │   ├── Register.tsx
│   │   │   └── ForgotPassword.tsx
│   │   │
│   │   └── (app)/
│   │       ├── Layout.tsx      # Main layout (navbar + sidebar)
│   │       │
│   │       ├── comanda/
│   │       │   ├── index.tsx   # Home (lista serviços)
│   │       │   ├── create.tsx  # Novo serviço (modal)
│   │       │   └── [id].tsx    # Detalhes do serviço
│   │       │
│   │       ├── staff/
│   │       │   ├── schedule.tsx    # Agenda (calendário)
│   │       │   ├── earnings.tsx    # Meus ganhos
│   │       │   └── advances.tsx    # Histórico de vales
│   │       │
│   │       ├── dashboard.tsx   # Dashboard (resumo do dia)
│   │       └── settings.tsx     # Perfil + Configurações
│   │
│   ├── components/
│   │   ├── shared/
│   │   │   ├── Button.tsx
│   │   │   ├── Card.tsx
│   │   │   ├── Input.tsx
│   │   │   ├── Modal.tsx
│   │   │   ├── Header.tsx
│   │   │   ├── Sidebar.tsx
│   │   │   ├── Loading.tsx
│   │   │   ├── EmptyState.tsx
│   │   │   └── ErrorBoundary.tsx
│   │   │
│   │   ├── comanda/
│   │   │   ├── CommandCard.tsx
│   │   │   ├── ServiceSelector.tsx
│   │   │   ├── CustomerSearch.tsx
│   │   │   └── TodayStats.tsx
│   │   │
│   │   └── staff/
│   │       ├── ScheduleCard.tsx
│   │       ├── EarningsChart.tsx
│   │       ├── AdvanceForm.tsx
│   │       ├── CommissionCard.tsx
│   │       └── AdvanceHistory.tsx
│   │
│   ├── store/
│   │   ├── store.ts            # Redux store config
│   │   ├── slices/
│   │   │   ├── authSlice.ts    # Auth state
│   │   │   ├── commandSlice.ts # Comanda state
│   │   │   ├── appointmentSlice.ts # Agenda state
│   │   │   └── earningsSlice.ts    # Ganhos state
│   │   └── hooks.ts            # useAppDispatch, useAppSelector
│   │
│   ├── api/
│   │   ├── client.ts           # Axios instance
│   │   ├── auth.ts             # Auth endpoints
│   │   ├── commands.ts         # Comanda endpoints
│   │   ├── appointments.ts     # Agenda endpoints
│   │   ├── earnings.ts         # Ganhos endpoints
│   │   └── services.ts         # Serviços endpoints
│   │
│   ├── hooks/
│   │   ├── useAuth.ts
│   │   ├── useCommands.ts
│   │   ├── useAppointments.ts
│   │   ├── useEarnings.ts
│   │   └── useFetch.ts
│   │
│   ├── types/
│   │   ├── auth.ts
│   │   ├── commands.ts
│   │   ├── appointments.ts
│   │   ├── earnings.ts
│   │   ├── services.ts
│   │   └── index.ts
│   │
│   ├── utils/
│   │   ├── formatters.ts       # Moeda, data, etc
│   │   ├── validators.ts       # Email, senha, etc
│   │   ├── storage.ts          # LocalStorage wrapper
│   │   ├── date-helpers.ts
│   │   └── constants.ts
│   │
│   ├── theme/
│   │   ├── colors.ts
│   │   ├── typography.ts
│   │   └── spacing.ts
│   │
│   ├── middleware/
│   │   ├── auth.ts             # Auth guard
│   │   └── errorHandler.ts
│   │
│   └── service-worker/
│       ├── sw.ts               # Service Worker
│       └── workbox-config.ts
│
├── vite.config.ts
├── tsconfig.json
├── tailwind.config.ts
├── postcss.config.js
├── package.json
├── pnpm-lock.yaml (ou yarn.lock)
└── README.md
```

---

## Personas & Fluxos

### Persona 1: Funcionária (Comanda Focus)

**Nome:** Michelle Ferreira  
**Idade:** 28 anos  
**Profissão:** Cabeleireira  
**Objetivo:** Lançar serviços rapidamente e acompanhar faturamento

**Fluxo Principal:**

```
App abre
  ↓
Tela Home (Comanda)
  ├─ Vê serviços do dia
  ├─ Clica "Novo Serviço"
  │   ├─ Busca cliente
  │   ├─ Seleciona serviço
  │   ├─ [Opcional] Observações
  │   └─ Confirma
  └─ ✅ Feedback visual
```

### Persona 2: Profissional (Staff Focus)

**Nome:** Vilma Oliveira  
**Idade:** 35 anos  
**Profissão:** Esteticista  
**Objetivo:** Gerenciar agenda e acompanhar ganhos

**Fluxo Principal:**

```
App abre
  ↓
Tela Home (Dashboard - opção 1)
ou
Tela Staff → Agenda (opção 2)
  ├─ Visualiza agenda do dia/semana/mês
  ├─ [Opcional] Clica "Meus Ganhos"
  │   ├─ Vê total acumulado
  │   ├─ Lista de comissões
  │   └─ Botão "Solicitar Vale"
  └─ Preenche valor + motivo
```

---

## Telas & Funcionalidades

### TELA 1: Login

```
┌─────────────────────────────────────────┐
│                                         │
│      BeautyFlow                         │
│      Salão de Beleza                    │
│                                         │
│  ┌─────────────────────────────────┐   │
│  │ Email ou Celular                │   │
│  │ [__________________]             │   │
│  └─────────────────────────────────┘   │
│                                         │
│  ┌─────────────────────────────────┐   │
│  │ Senha                           │   │
│  │ [__________________] 👁️          │   │
│  └─────────────────────────────────┘   │
│                                         │
│  ☐ Lembrar-me neste dispositivo        │
│                                         │
│  [    ENTRAR    ]                       │
│                                         │
│  Esqueci a senha? Criar conta           │
│                                         │
└─────────────────────────────────────────┘
```

**Funcionalidades:**
- Email/telefone com validação
- Password com toggle visibility
- Remember me (localStorage)
- Forgot password link
- Sign up link
- Loading state
- Error messages amigáveis
- 401 → "Email ou senha inválidos"
- 403 → "Conta desativada"

**API Calls:**
- `POST /api/auth/login` → JWT tokens
- `GET /api/auth/validate` (ao abrir app com token salvo)

---

### TELA 2: Home / Dashboard (Visão Unificada)

```
┌────────────────────────────────────────┐
│ ≡  BeautyFlow           👤 ⚙️          │
├────────────────────────────────────────┤
│                                        │
│ 👋 Bem-vinda, Michelle!                │
│ Hoje: 19 de Abril de 2026              │
│                                        │
│ ┌──────────────┬──────────────┐        │
│ │ Agendamentos │ Total        │        │
│ │      3       │ R$ 450,00    │        │
│ └──────────────┴──────────────┘        │
│                                        │
│ ╔════════════════════════════════════╗ │
│ ║   MÓDULO COMANDA                   ║ │
│ ╠════════════════════════════════════╣ │
│ ║ Serviços Lançados Hoje:  3         ║ │
│ ║ ┌──────────────────────────────┐   ║ │
│ ║ │ 10:30 - Ana Silva            │   ║ │
│ ║ │ 🎨 Alisamento - R$ 150       │   ║ │
│ ║ │ Status: ✅ Lançado           │   ║ │
│ ║ └──────────────────────────────┘   ║ │
│ ║ ┌──────────────────────────────┐   ║ │
│ ║ │ 11:45 - Maria Oliveira       │   ║ │
│ ║ │ 💅 Manicure - R$ 50          │   ║ │
│ ║ │ Status: ✅ Lançado           │   ║ │
│ ║ └──────────────────────────────┘   ║ │
│ ║ ┌──────────────────────────────┐   ║ │
│ ║ │ 14:00 - João Santos          │   ║ │
│ ║ │ 💇 Corte - R$ 40             │   ║ │
│ ║ │ Status: ✅ Lançado           │   ║ │
│ ║ └──────────────────────────────┘   ║ │
│ ║ [  + NOVO SERVIÇO  ]                ║ │
│ ╚════════════════════════════════════╝ │
│                                        │
│ ╔════════════════════════════════════╗ │
│ ║   MÓDULO STAFF                     ║ │
│ ╠════════════════════════════════════╣ │
│ ║ Próximos Agendamentos:  2           ║ │
│ ║ ┌──────────────────────────────┐   ║ │
│ ║ │ 15:30 - João Cabelo          │   ║ │
│ ║ │ 💇 Corte (30min)             │   ║ │
│ ║ │ Status: Confirmado ✓         │   ║ │
│ ║ └──────────────────────────────┘   ║ │
│ ║ [VER AGENDA COMPLETA]               ║ │
│ ╚════════════════════════════════════╝ │
│                                        │
│ ╔════════════════════════════════════╗ │
│ ║   MEUS GANHOS (Este Mês)            ║ │
│ ║                                     ║ │
│ ║   Total: R$ 2.845,50                ║ │
│ ║   Pendente: R$ 2.845,50             ║ │
│ ║   Já Recebido: R$ 0,00              ║ │
│ ║                                     ║ │
│ ║   [VER DETALHES]                    ║ │
│ ╚════════════════════════════════════╝ │
│                                        │
└────────────────────────────────────────┘
```

**Funcionalidades:**
- Greeting com nome da usuária
- Data/hora atual
- Cards de resumo (agendamentos, faturamento)
- Resumo dos 2 módulos na mesma tela
- Links para acessar cada módulo
- Pull-to-refresh
- Real-time updates

**Endpoints:**
- `GET /api/dashboard/metrics`
- `GET /api/commands/today`
- `GET /api/appointments/today`
- `GET /api/earnings/summary?period=month`

---

### TELA 3: Comanda - Home

```
┌────────────────────────────────────────┐
│ ≡  Comanda                   +         │
├────────────────────────────────────────┤
│                                        │
│ Serviços Registrados Hoje              │
│ ┌────────────────────────────────────┐ │
│ │ Total: R$ 450,00  |  3 serviços   │ │
│ └────────────────────────────────────┘ │
│                                        │
│ ┌────────────────────────────────────┐ │
│ │ 10:30 - Ana Silva                  │ │
│ │ 🎨 Alisamento Protector            │ │
│ │ R$ 150,00                          │ │
│ │ ✅ Confirmado                      │ │
│ │ [⋮] Editar | Deletar               │ │
│ └────────────────────────────────────┘ │
│                                        │
│ ┌────────────────────────────────────┐ │
│ │ 11:45 - Maria Oliveira             │ │
│ │ 💅 Manicure                        │ │
│ │ R$ 50,00                           │ │
│ │ ✅ Confirmado                      │ │
│ │ [⋮] Editar | Deletar               │ │
│ └────────────────────────────────────┘ │
│                                        │
│ ┌────────────────────────────────────┐ │
│ │ 14:00 - João Santos                │ │
│ │ 💇 Corte                           │ │
│ │ R$ 40,00                           │ │
│ │ ✅ Confirmado                      │ │
│ │ [⋮] Editar | Deletar               │ │
│ └────────────────────────────────────┘ │
│                                        │
│           [+ NOVO SERVIÇO]             │
│          (Floating button)             │
│                                        │
└────────────────────────────────────────┘
```

**Funcionalidades:**
- Total do dia em destaque
- Cards de serviços com scroll
- Ações: editar, deletar
- Swipe para revelar opções
- Real-time sync
- Pull-to-refresh
- Filtro por status (todos/confirmado/pendente)

**Endpoints:**
- `GET /api/commands/today`
- `PUT /api/commands/{id}`
- `DELETE /api/commands/{id}`

---

### TELA 4: Comanda - Novo Serviço (Modal/Page)

```
┌────────────────────────────────────────┐
│ ✕  NOVO SERVIÇO                  [X]  │
├────────────────────────────────────────┤
│                                        │
│ PASSO 1: BUSCAR CLIENTE                │
│ ┌────────────────────────────────────┐ │
│ │ 🔍 Buscar cliente...               │ │
│ │ [__________________________]        │ │
│ └────────────────────────────────────┘ │
│                                        │
│ Recentes:                              │
│ ┌────────────────────────────────────┐ │
│ │ ✓ Ana Silva (5 atendimentos)       │ │
│ │   (Última: 15/abr)                 │ │
│ └────────────────────────────────────┘ │
│ ┌────────────────────────────────────┐ │
│ │ Maria Oliveira (2 atendimentos)    │ │
│ │   (Última: 10/abr)                 │ │
│ └────────────────────────────────────┘ │
│                                        │
│ [+ Novo Cliente]                       │
│                                        │
│ ─────────────────────────────────────  │
│                                        │
│ PASSO 2: SELECIONAR SERVIÇO            │
│ ┌────────────────────────────────────┐ │
│ │ 🎨 Alisamento Protector - R$ 150  │ │
│ │ 💅 Manicure - R$ 50                │ │
│ │ 💇 Corte - R$ 40                  │ │
│ │ ✨ Pedicure - R$ 60                │ │
│ │ 🧴 Cauterização - R$ 80            │ │
│ └────────────────────────────────────┘ │
│                                        │
│ ─────────────────────────────────────  │
│                                        │
│ PASSO 3: OBSERVAÇÕES (OPCIONAL)        │
│ ┌────────────────────────────────────┐ │
│ │ Ex: Usou shampoo XYZ, cabelo...    │ │
│ │ [________________________________] │ │
│ │ [________________________________] │ │
│ └────────────────────────────────────┘ │
│                                        │
│ [CANCELAR]  [LANÇAR]                   │
│                                        │
└────────────────────────────────────────┘
```

**Fluxo:**
1. Busca cliente com debounce
2. Mostrar recentes no topo
3. Selecionar serviço (com ícone/categoria)
4. [Opcional] Notas
5. Botão confirmar com loading
6. Toast de sucesso

**Validações:**
- Cliente selecionado ✓
- Serviço selecionado ✓
- Feedback visual antes de enviar

**Endpoints:**
- `GET /api/customers/search?q={query}`
- `GET /api/services`
- `POST /api/commands/add-service`

---

### TELA 5: Staff - Agenda

```
┌────────────────────────────────────────┐
│ ≡  Agenda                              │
├────────────────────────────────────────┤
│                                        │
│ ◀ Abr 19 20 21 22 23 24 25 ▶           │
│ [19⬛] [20] [21] [22] [23]...           │
│                                        │
│ AGENDAMENTOS PARA: 19 DE ABRIL         │
│ ┌────────────────────────────────────┐ │
│ │ 10:30 - Ana Silva                  │ │
│ │ 🎨 Alisamento Protector (1h30)    │ │
│ │ Status: Confirmado ✓               │ │
│ │ [DETALHES]                         │ │
│ └────────────────────────────────────┘ │
│                                        │
│ ┌────────────────────────────────────┐ │
│ │ 12:15 - Maria Oliveira             │ │
│ │ 💅 Manicure (45min)                │ │
│ │ Status: Pendente ⏳                 │ │
│ │ [DETALHES] [CONFIRMAR]             │ │
│ └────────────────────────────────────┘ │
│                                        │
│ ┌────────────────────────────────────┐ │
│ │ 14:00 - João Santos                │ │
│ │ 💇 Corte (30min)                   │ │
│ │ Status: Confirmado ✓               │ │
│ │ [DETALHES]                         │ │
│ └────────────────────────────────────┘ │
│                                        │
│ [DIA] [SEMANA] [MÊS]                   │
│                                        │
└────────────────────────────────────────┘
```

**Funcionalidades:**
- Calendário com swipe (mobile-friendly)
- Destaque de dias com agendamento
- Horários com status visual
- Tap abre detalhes
- Filtro por período (dia/semana/mês)
- Real-time updates
- Cores por status

**Endpoints:**
- `GET /api/staff/{id}/appointments?date={date}`
- `GET /api/staff/{id}/schedule?from={date}&to={date}`

---

### TELA 6: Staff - Meus Ganhos

```
┌────────────────────────────────────────┐
│ ≡  Meus Ganhos                         │
├────────────────────────────────────────┤
│                                        │
│ PERÍODO: ABRIL 2026                    │
│ ◀ [MARÇO] [ABRIL] [MAIO] ▶             │
│                                        │
│ ┌────────────────────────────────────┐ │
│ │  TOTAL ACUMULADO                   │ │
│ │                                    │ │
│ │        R$ 2.845,50                 │ │
│ │                                    │ │
│ │  ┌──────────────┬──────────────┐   │ │
│ │  │ Pendente     │ Já Recebido  │   │ │
│ │  │ R$ 2.845,50  │ R$ 0,00      │   │ │
│ │  └──────────────┴──────────────┘   │ │
│ └────────────────────────────────────┘ │
│                                        │
│ DETALHAMENTO                           │
│ ┌────────────────────────────────────┐ │
│ │ 19/abr - Alisamento                │ │
│ │        Michelle - R$ 150,00  ✓    │ │
│ │                                    │ │
│ │ 19/abr - Manicure                  │ │
│ │        Vilma - R$ 50,00      ✓    │ │
│ │                                    │ │
│ │ 18/abr - Corte                     │ │
│ │        João - R$ 40,00       ✓    │ │
│ │                                    │ │
│ │ 17/abr - Pedicure                  │ │
│ │        Maria - R$ 60,00      ✓    │ │
│ │                                    │ │
│ │ 16/abr - Cauterização              │ │
│ │        Ana - R$ 80,00        ✓    │ │
│ └────────────────────────────────────┘ │
│ [Scroll para mais...]                  │
│                                        │
│ [SOLICITAR VALE]                       │
│                                        │
└────────────────────────────────────────┘
```

**Funcionalidades:**
- Período selecionável (mês/semana/dia com swipe)
- Card destacado com total
- Breakdown: pendente vs pago
- Lista de comissões
- Status visual (✓ pago / ⏳ pendente)
- Scroll infinito
- Filtros por status (opcional)

**Endpoints:**
- `GET /api/staff/{id}/earnings?period=month&from=&to=`
- `GET /api/staff/{id}/commissions?period=month`

---

### TELA 7: Staff - Solicitar Vale (Modal)

```
┌────────────────────────────────────────┐
│ ✕  SOLICITAR VALE                [X]  │
├────────────────────────────────────────┤
│                                        │
│ Saldo Disponível:                      │
│ ┌────────────────────────────────────┐ │
│ │         R$ 2.845,50                │ │
│ └────────────────────────────────────┘ │
│                                        │
│ ─────────────────────────────────────  │
│                                        │
│ VALOR DESEJADO *                       │
│ ┌────────────────────────────────────┐ │
│ │ R$ [______________]                │ │
│ │                                    │ │
│ │ ⚠️ Máximo: R$ 2.845,50             │ │
│ └────────────────────────────────────┘ │
│                                        │
│ ─────────────────────────────────────  │
│                                        │
│ MOTIVO (OPCIONAL)                      │
│ ┌────────────────────────────────────┐ │
│ │ Ex: Emergência médica              │ │
│ │ [________________________________] │ │
│ │ [________________________________] │ │
│ └────────────────────────────────────┘ │
│                                        │
│ ─────────────────────────────────────  │
│                                        │
│ ☑ URGÊNCIA                             │
│   (Acelera aprovação do admin)        │ │
│                                        │
│ ─────────────────────────────────────  │
│                                        │
│ [CANCELAR]  [SOLICITAR]                │
│                                        │
└────────────────────────────────────────┘
```

**Funcionalidades:**
- Mostra saldo disponível
- Input de valor com validação
- Máximo visível (saldo)
- Campo motivo (opcional)
- Checkbox de urgência
- Feedback de erro se > saldo
- Loading state ao enviar

**Validações:**
- Valor > 0 ✓
- Valor <= saldo ✓
- Feedback em tempo real

**Endpoints:**
- `POST /api/staff/{id}/advance-request`

---

### TELA 8: Staff - Histórico de Vales

```
┌────────────────────────────────────────┐
│ ≡  Histórico de Vales                  │
├────────────────────────────────────────┤
│                                        │
│ APROVADO ✓                             │
│ ┌────────────────────────────────────┐ │
│ │ R$ 500,00 - 15/abr                 │ │
│ │ Status: Pagto em 16/abr             │ │
│ │ Motivo: Urgência médica             │ │
│ │ [DETALHES]                          │ │
│ └────────────────────────────────────┘ │
│                                        │
│ PENDENTE ⏳                             │
│ ┌────────────────────────────────────┐ │
│ │ R$ 300,00 - 18/abr                 │ │
│ │ Status: Aguardando admin            │ │
│ │ Motivo: Emergência                  │ │
│ │ [DETALHES]                          │ │
│ └────────────────────────────────────┘ │
│                                        │
│ RECUSADO ✗                             │
│ ┌────────────────────────────────────┐ │
│ │ R$ 1.000,00 - 10/abr               │ │
│ │ Status: Recusado                    │ │
│ │ Motivo: Saldo insuficiente          │ │
│ │ [DETALHES]                          │ │
│ └────────────────────────────────────┘ │
│                                        │
│ [Scroll para mais...]                  │
│                                        │
└────────────────────────────────────────┘
```

**Funcionalidades:**
- Separa por status (aprovado/pendente/recusado)
- Data e valor visível
- Motivo exibido
- Cores por status
- Scroll infinito
- Modal com detalhes se clicar

**Endpoints:**
- `GET /api/staff/{id}/advances`

---

### TELA 9: Settings / Perfil

```
┌────────────────────────────────────────┐
│ ≡  Configurações                       │
├────────────────────────────────────────┤
│                                        │
│  👤 PERFIL                             │
│  ┌────────────────────────────────────┐ │
│  │ Michelle Ferreira                  │ │
│  │ michelle@salon.com                 │ │
│  │ (11) 98765-4321                    │ │
│  │ Cabeleireira                       │ │
│  │ [EDITAR PERFIL]                    │ │
│  └────────────────────────────────────┘ │
│                                        │
│  ─────────────────────────────────────  │
│                                        │
│  ⚙️  CONFIGURAÇÕES                     │
│  ┌────────────────────────────────────┐ │
│  │ Notificações                       │ │
│  │   ✓ Novas tarefas                  │ │
│  │   ✓ Vale aprovado/recusado         │ │
│  │   ○ Email                          │ │
│  │   ✓ Push (navegador)               │ │
│  │                                    │ │
│  │ Idioma: Português (BR)             │ │
│  │ Modo Escuro: ○ ON / ● OFF          │ │
│  │                                    │ │
│  │ [PRIVACIDADE E SEGURANÇA]          │ │
│  │ [SOBRE O APP]                      │ │
│  └────────────────────────────────────┘ │
│                                        │
│  ─────────────────────────────────────  │
│                                        │
│  [SAIR DA CONTA]                       │
│                                        │
└────────────────────────────────────────┘
```

**Funcionalidades:**
- Editar nome, telefone, etc
- Toggles de notificação
- Idioma (português)
- Sobre o app (versão)
- Logout com confirmação

---

## API Endpoints

### Autenticação (5 endpoints)

```typescript
// Auth
POST   /api/auth/login              // Email + senha → JWT
POST   /api/auth/register           // Registrar nova conta
POST   /api/auth/logout             // Logout
POST   /api/auth/forgot-password    // Solicitar reset
POST   /api/auth/reset-password     // Confirmar reset
GET    /api/auth/validate           // Validar token
POST   /api/auth/refresh            // Renovar token
```

### Serviços (3 endpoints)

```typescript
GET    /api/services                // Listar todos
GET    /api/services/{id}           // Detalhes
GET    /api/services/search?q=      // Buscar
```

### Clientes (2 endpoints)

```typescript
GET    /api/customers/search?q=     // Buscar
POST   /api/customers               // Criar novo
```

### Comandas (5 endpoints)

```typescript
POST   /api/commands/add-service    // Lançar serviço
GET    /api/commands/today          // Serviços do dia
GET    /api/commands/{id}           // Detalhes
PUT    /api/commands/{id}           // Editar
DELETE /api/commands/{id}           // Deletar
```

### Agendamentos (5 endpoints)

```typescript
GET    /api/appointments/today      // Do dia
GET    /api/appointments/schedule?from=&to=  // Por período
GET    /api/appointments/{id}       // Detalhes
PUT    /api/appointments/{id}       // Editar status
DELETE /api/appointments/{id}       // Cancelar
```

### Ganhos (4 endpoints)

```typescript
GET    /api/staff/{id}/earnings?period=month&from=&to=
GET    /api/staff/{id}/commissions  // Lista de comissões
POST   /api/staff/{id}/advance-request
GET    /api/staff/{id}/advances     // Histórico de vales
```

### Dashboard (1 endpoint)

```typescript
GET    /api/dashboard/metrics       // Resumo do dia
```

---

## Redux Store Design

### Store Structure

```typescript
// store/store.ts
export interface RootState {
  auth: AuthState;           // Login + tokens
  commands: CommandState;    // Serviços lançados
  appointments: AppointmentState;  // Agenda
  earnings: EarningsState;   // Ganhos + vales
}

interface AuthState {
  user: User | null;
  token: string | null;
  refreshToken: string | null;
  isLoading: boolean;
  error: string | null;
}

interface CommandState {
  items: Command[];
  todayTotal: number;
  isLoading: boolean;
  error: string | null;
}

interface AppointmentState {
  list: Appointment[];
  selected: Appointment | null;
  isLoading: boolean;
  error: string | null;
}

interface EarningsState {
  commissions: Commission[];
  advances: AdvanceRequest[];
  totalBalance: number;
  periodTotal: number;
  isLoading: boolean;
  error: string | null;
}
```

### Slices

```typescript
// Cada slice com:
// - Initial state
// - Reducers (sync actions)
// - Extra reducers (async thunks)
// - Thunks (API calls)

// authSlice.ts
- loginAsync(payload)
- registerAsync(payload)
- logoutAsync()
- validateTokenAsync()
- refreshTokenAsync()

// commandSlice.ts
- fetchTodayCommandsAsync()
- addServiceAsync(payload)
- deleteCommandAsync(id)
- updateCommandAsync(payload)

// appointmentSlice.ts
- fetchTodayAsync()
- fetchScheduleAsync(dates)
- fetchByIdAsync(id)
- updateStatusAsync(payload)

// earningsSlice.ts
- fetchEarningsAsync(period)
- fetchAdvancesAsync()
- submitAdvanceAsync(payload)
```

---

## TypeScript Interfaces

### Auth Types

```typescript
// types/auth.ts
export interface User {
  id: string;
  email: string;
  name: string;
  phone?: string;
  role: 'staff' | 'admin';
  salon_id: string;
  created_at: string;
}

export interface LoginPayload {
  email: string;
  password: string;
}

export interface AuthResponse {
  access_token: string;
  refresh_token: string;
  expires_in: number;
  user: User;
}
```

### Commands Types

```typescript
// types/commands.ts
export interface Command {
  id: number;
  customer_id: number;
  service_id: number;
  employee_id: number;
  price: number;
  notes?: string;
  created_at: string;
  // Denormalized
  customer?: Customer;
  service?: Service;
}

export interface AddCommandPayload {
  customer_id: number;
  service_id: number;
  notes?: string;
}
```

### Appointments Types

```typescript
// types/appointments.ts
export type AppointmentStatus = 'Pendente' | 'Confirmado' | 'Finalizado';

export interface Appointment {
  id: number;
  customer_id: number;
  employee_id: number;
  service_id: number;
  start_time: string;  // ISO 8601
  end_time: string;
  status: AppointmentStatus;
  notes?: string;
  created_at: string;
  // Denormalized
  customer?: Customer;
  employee?: Employee;
  service?: Service;
}
```

### Earnings Types

```typescript
// types/earnings.ts
export interface Commission {
  id: number;
  employee_id: number;
  amount: number;
  service_name: string;
  date: string;
  paid: boolean;
}

export interface AdvanceRequest {
  id: number;
  employee_id: number;
  amount: number;
  reason?: string;
  status: 'pending' | 'approved' | 'rejected';
  requested_at: string;
  reviewed_at?: string;
  paid_at?: string;
}
```

---

## Componentes Reutilizáveis

### Shared Components

```typescript
// Button.tsx
interface ButtonProps {
  label: string;
  onClick: () => void;
  variant?: 'primary' | 'secondary' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  loading?: boolean;
  disabled?: boolean;
  icon?: ReactNode;
  fullWidth?: boolean;
}

// Card.tsx
interface CardProps {
  title?: string;
  children: ReactNode;
  onClick?: () => void;
  variant?: 'default' | 'success' | 'warning' | 'danger';
  padding?: 'sm' | 'md' | 'lg';
}

// Input.tsx
interface InputProps {
  label?: string;
  placeholder?: string;
  value: string;
  onChange: (value: string) => void;
  type?: 'email' | 'password' | 'text' | 'tel';
  error?: string;
  disabled?: boolean;
  icon?: ReactNode;
}

// Modal.tsx
interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  footer?: ReactNode;
  size?: 'sm' | 'md' | 'lg';
}

// Loading.tsx
interface LoadingProps {
  size?: 'sm' | 'md' | 'lg';
  fullPage?: boolean;
  message?: string;
}

// EmptyState.tsx
interface EmptyStateProps {
  icon: ReactNode;
  title: string;
  message: string;
  action?: { label: string; onClick: () => void };
}
```

### Comanda Components

```typescript
// CommandCard.tsx
interface CommandCardProps {
  command: Command;
  onEdit?: () => void;
  onDelete?: () => void;
}

// ServiceSelector.tsx
interface ServiceSelectorProps {
  services: Service[];
  selected: Service | null;
  onSelect: (service: Service) => void;
  loading?: boolean;
}

// CustomerSearch.tsx
interface CustomerSearchProps {
  onSelect: (customer: Customer) => void;
  loading?: boolean;
}

// TodayStats.tsx
interface TodayStatsProps {
  total: number;
  count: number;
}
```

### Staff Components

```typescript
// ScheduleCard.tsx
interface ScheduleCardProps {
  appointment: Appointment;
  onConfirm?: () => void;
  onEdit?: () => void;
}

// EarningsChart.tsx
interface EarningsChartProps {
  data: Commission[];
  period: 'day' | 'week' | 'month';
}

// AdvanceForm.tsx
interface AdvanceFormProps {
  maxAmount: number;
  onSubmit: (amount: number, reason?: string) => void;
}

// CommissionCard.tsx
interface CommissionCardProps {
  commission: Commission;
}
```

---

## Design System

### Paleta de Cores

```typescript
export const colors = {
  primary: {
    50: '#F3E5FF',
    100: '#E1C3FF',
    400: '#A855F7',  // Main
    500: '#9D4EDD',
    600: '#8B41D1',
    900: '#5E2CB2',
  },
  secondary: {
    400: '#1EFFF5',
    500: '#00E5E8',  // Main
    600: '#00CDD0',
  },
  accent: {
    400: '#FF805F',  // Main
    500: '#FF6B4A',
  },
  neutral: {
    0: '#FFFFFF',
    50: '#F8F8F8',
    100: '#F0F0F0',
    200: '#E8E8E8',
    500: '#808080',
    900: '#000000',
  },
  semantic: {
    success: '#10B981',
    warning: '#F59E0B',
    danger: '#EF4444',
    info: '#3B82F6',
  },
};
```

### Tipografia

```typescript
export const typography = {
  display: { fontSize: '32px', fontWeight: 'bold' },
  h1: { fontSize: '28px', fontWeight: 'bold' },
  h2: { fontSize: '24px', fontWeight: '600' },
  h3: { fontSize: '20px', fontWeight: '600' },
  bodyLarge: { fontSize: '16px', fontWeight: '400' },
  body: { fontSize: '14px', fontWeight: '400' },
  bodySmall: { fontSize: '12px', fontWeight: '400' },
  caption: { fontSize: '11px', fontWeight: '400' },
};
```

### Spacing

```typescript
export const spacing = {
  xs: '4px',
  sm: '8px',
  md: '12px',
  lg: '16px',
  xl: '24px',
  xxl: '32px',
};
```

---

## PWA Features

### Service Worker Setup

```typescript
// src/service-worker/sw.ts

// Cache estratégico:
// - Cache-first: assets estáticos (JS, CSS, images)
// - Network-first: API calls (com fallback cache)
// - Stale-while-revalidate: dados não-críticos

// Offline:
// - Store commands localmente em IndexedDB
// - Sync quando conectar novamente
// - Queue de requests pendentes

// Push Notifications:
// - Firebase Cloud Messaging
// - Notificação quando vale é aprovado
// - Notificação de novo agendamento
```

### Manifest.json

```json
{
  "name": "BeautyFlow - Funcionárias",
  "short_name": "BeautyFlow",
  "description": "App para lançar serviços e gerenciar ganhos",
  "start_url": "/",
  "scope": "/",
  "display": "standalone",
  "background_color": "#ffffff",
  "theme_color": "#A855F7",
  "orientation": "portrait-primary",
  "icons": [
    {
      "src": "/icon-192x192.png",
      "sizes": "192x192",
      "type": "image/png",
      "purpose": "any"
    },
    {
      "src": "/icon-512x512.png",
      "sizes": "512x512",
      "type": "image/png",
      "purpose": "any"
    }
  ],
  "screenshots": [
    {
      "src": "/screenshot1.png",
      "sizes": "540x720",
      "type": "image/png",
      "form_factor": "narrow"
    }
  ]
}
```

### Install & Install Prompt

```typescript
// Hook para mostrar "Instalar App"
export const useInstallPrompt = () => {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent>();
  const [isInstallable, setIsInstallable] = useState(false);

  useEffect(() => {
    const handler = (e: BeforeInstallPromptEvent) => {
      e.preventDefault();
      setDeferredPrompt(e);
      setIsInstallable(true);
    };

    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const install = async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    setIsInstallable(false);
  };

  return { isInstallable, install };
};
```

---

## Fluxos Críticos

### Fluxo 1: Lançar Serviço (3 minutos)

```
Michelle abre app
  ↓
[Se não autenticado → Login]
  ↓
Home / Dashboard
  ↓
Toca "Novo Serviço" (FAB)
  ↓
Modal abre
  ├─ Busca cliente: "Ana"
  │   ├─ API: GET /api/customers/search?q=Ana
  │   └─ Mostra recentes
  ├─ Seleciona: "Ana Silva"
  │   └─ Redux dispatch
  ├─ Seleciona serviço: "Alisamento - R$ 150"
  │   └─ Redux dispatch
  ├─ [Opcional] Adiciona notas
  └─ Clica "LANÇAR"
    ├─ Validação client-side
    ├─ API: POST /api/commands/add-service
    │   {
    │     "customer_id": 5,
    │     "service_id": 1,
    │     "notes": "..."
    │   }
    ├─ ✅ Toast: "Serviço lançado com sucesso!"
    ├─ Modal fecha
    └─ Home list atualiza (real-time)

Tempo total: ~3 minutos
```

### Fluxo 2: Solicitar Vale (5 minutos)

```
Vilma abre app
  ↓
Navegação → Módulo STAFF
  ↓
Toca "Meus Ganhos"
  ├─ API: GET /api/staff/{id}/earnings?period=month
  └─ Mostra: R$ 2.845,50
  ↓
Toca "Solicitar Vale"
  ↓
Modal abre
  ├─ Mostra saldo: R$ 2.845,50
  ├─ Input: R$ 500
  ├─ [Opcional] Motivo: "Emergência"
  ├─ Checkbox: "Urgência" ✓
  └─ Clica "SOLICITAR"
    ├─ Validação: 500 <= 2.845,50 ✓
    ├─ API: POST /api/staff/{id}/advance-request
    │   {
    │     "amount": 500,
    │     "reason": "Emergência",
    │     "is_urgent": true
    │   }
    ├─ ✅ Toast: "Vale solicitado com sucesso!"
    ├─ Modal fecha
    ├─ Redux update
    └─ Admin recebe notificação

Tempo total: ~5 minutos
```

### Fluxo 3: Visualizar Agenda (2 minutos)

```
Michelle abre app
  ↓
Navegação → Módulo STAFF
  ↓
Toca "Agenda"
  ├─ API: GET /api/staff/{id}/appointments?date=2026-04-19
  └─ Mostra lista de agendamentos
  ↓
[Opcional] Swipe em calendário para outro dia
  ├─ API chamada com nova data
  └─ Lista atualiza
  ↓
[Opcional] Toca em agendamento
  ├─ Modal com detalhes
  │   ├─ Cliente
  │   ├─ Serviço
  │   ├─ Horário
  │   └─ Status
  └─ Modal fecha

Tempo total: ~2 minutos
```

---

## Roadmap de Implementação

### Phase 1: MVP (4-5 semanas)

#### Semana 1: Setup + Auth
- [ ] Scaffolding Vite + React
- [ ] TypeScript setup
- [ ] Tailwind CSS
- [ ] Redux setup
- [ ] Axios client
- [ ] Login page
- [ ] Register page
- [ ] Auth flow completo

#### Semana 2: Comanda Module
- [ ] Home/Dashboard page
- [ ] Comanda home (lista serviços)
- [ ] Novo serviço modal
- [ ] API integration
- [ ] Real-time updates
- [ ] Error handling

#### Semana 3: Staff Module
- [ ] Agenda page (calendário)
- [ ] Meus ganhos page
- [ ] Solicitar vale modal
- [ ] Histórico de vales
- [ ] API integration
- [ ] Filters e sorting

#### Semana 4: Polish + PWA
- [ ] Settings/Perfil page
- [ ] Service Worker (offline)
- [ ] PWA manifest
- [ ] Install prompt
- [ ] Notifications
- [ ] Testing (unit + E2E)
- [ ] Bug fixes

#### Semana 5: Deployment
- [ ] Final QA
- [ ] Performance optimization
- [ ] Security audit
- [ ] Deploy staging
- [ ] Deploy production
- [ ] Monitoring setup

---

## Checklist de Desenvolvimento

### Phase 1: Setup
- [ ] Git repository created
- [ ] `npm init vite@latest` ou similar
- [ ] TypeScript configured
- [ ] Tailwind CSS setup
- [ ] ESLint + Prettier
- [ ] Redux store
- [ ] Axios client
- [ ] Folder structure

### Phase 2: Authentication
- [ ] Login page UI
- [ ] Register page UI
- [ ] Form validation
- [ ] API integration
- [ ] JWT storage (localStorage)
- [ ] Token refresh logic
- [ ] Protected routes
- [ ] Logout flow
- [ ] Error handling

### Phase 3: Comanda Module
- [ ] Home/Dashboard page
- [ ] Comanda list view
- [ ] Service cards
- [ ] New service modal
- [ ] Client search
- [ ] Service selector
- [ ] Observations field
- [ ] Add service API
- [ ] Real-time sync
- [ ] Delete/edit functionality
- [ ] Offline queue
- [ ] Loading states
- [ ] Error messages

### Phase 4: Staff Module
- [ ] Dashboard view
- [ ] Schedule page
- [ ] Calendar widget
- [ ] Appointment cards
- [ ] Appointment details
- [ ] Earnings page
- [ ] Period selector
- [ ] Commission list
- [ ] Advance request modal
- [ ] Advance history
- [ ] Charts (optional)
- [ ] APIs integrated
- [ ] Loading/error states

### Phase 5: Settings & Polish
- [ ] Profile page
- [ ] Settings page
- [ ] Edit profile
- [ ] Notifications toggle
- [ ] Language selector
- [ ] Dark mode (optional)
- [ ] About page
- [ ] Help/Support

### Phase 6: PWA & Testing
- [ ] Service Worker
- [ ] Offline detection
- [ ] Cache strategy
- [ ] Install prompt
- [ ] App icons
- [ ] Manifest.json
- [ ] HTTPS everywhere
- [ ] Unit tests
- [ ] Integration tests
- [ ] E2E tests
- [ ] Performance audit
- [ ] Accessibility check

### Phase 7: Deployment
- [ ] Environment variables (.env)
- [ ] Build optimization
- [ ] Code splitting
- [ ] Image optimization
- [ ] API base URL
- [ ] Error tracking (Sentry)
- [ ] Analytics
- [ ] Deploy to staging
- [ ] Deploy to production
- [ ] Monitoring
- [ ] Alerting

---

## Próximos Passos Imediatos

### Hoje
1. Revisar este documento
2. Criar repositório Git
3. Scaffold projeto Vite

### Esta Semana
1. Setup completo (TS, Tailwind, Redux)
2. Auth pages (login, register)
3. API client configurado

### Próxima Semana
1. Dashboard home
2. Comanda module (75%)
3. Start Staff module

---

**Documento completo e pronto para desenvolvimento!**

