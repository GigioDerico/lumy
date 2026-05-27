# Design: Página de Perfil do Usuário

**Data**: 2026-05-27  
**Status**: Aprovado  
**Plataforma**: Dashboard web (`app/(dashboard)`)  
**Rota**: `/perfil`

---

## Contexto

O `DashboardShell` exibe nome e cargo do usuário no header mas não oferece navegação para gerenciamento de conta. Esta feature cria a página `/perfil` e transforma o bloco de usuário do header em link clicável.

---

## Escopo

| Seção | Quem vê | O que faz |
|---|---|---|
| Dados pessoais | Todos | Editar nome; upload de foto de perfil |
| Segurança | Todos | Trocar senha via Supabase Auth |
| Salão | Somente `admin` | Editar nome do salão |
| Assinatura | Todos | Placeholder informativo do plano Lumy |

Fora de escopo: mudança de e-mail, campos extras de salão (endereço/telefone), integração real de billing.

---

## Arquitetura

### Entry point — DashboardShell

Arquivo: `components/lumy/dashboard-shell.tsx`  
Mudança: envolver o bloco `hidden sm:flex` (linhas 278-287) em `<Link href="/perfil">` com `cursor-pointer hover:opacity-80 transition-opacity`. O `<LogoutButton>` permanece **fora** do link.

### Rota e componentes

```
app/(dashboard)/perfil/
├── page.tsx                     ← Server Component: fetch + guard auth
└── _components/
    ├── perfil-page.tsx          ← Client layout, recebe props do server
    ├── dados-pessoais-card.tsx  ← nome + avatar upload
    ├── seguranca-card.tsx       ← troca de senha (client-only)
    ├── salao-card.tsx           ← nome do salão (admin only)
    └── assinatura-card.tsx      ← informativo de plano

features/perfil/
├── index.ts                     ← exports públicos
├── actions/
│   ├── update-profile.ts        ← Server Action: name, avatar_url
│   └── update-salon.ts          ← Server Action: salon name (admin guard)
└── schemas/
    └── perfil-schemas.ts        ← Zod schemas compartilhados
```

### Fluxo de dados

```
page.tsx (Server Component)
  ├── supabase.auth.getUser()           → userId, email
  ├── profiles.select(name, role, salon_id, avatar_url)
  └── [se admin] salons.select(name, created_at)
       ↓ props
  <PerfilPage>
    ├── <DadosPessoaisCard>    → update-profile (Server Action)
    ├── <SegurancaCard>        → supabase.auth.updateUser (browser client)
    ├── [role=admin] <SalaoCard> → update-salon (Server Action)
    └── <AssinaturaCard>       → display only
```

---

## Migration de banco de dados

### Nova coluna em `profiles`

```sql
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS avatar_url text;
```

### Supabase Storage

- Criar bucket `avatars` (público, para leitura sem auth)
- Path de upload: `avatars/{userId}` (sobrescreve ao alterar foto)
- RLS do bucket: INSERT/UPDATE apenas para o próprio `auth.uid()`

---

## Componentes — Comportamento detalhado

### `DadosPessoaisCard`

- Avatar: exibe `<img src={avatar_url}>` se existir, senão iniciais com fundo `bg-primary/10`
- "Alterar foto": `<input type="file" accept="image/*">` oculto, acionado por botão
  - Upload via `createBrowserClient().storage.from('avatars').upload()`
  - Após upload: chama `update-profile` com `avatar_url` retornada
- Nome: `<Input>` controlado + botão Salvar
  - Server Action `update-profile` valida com Zod e executa `profiles.update`
  - Sucesso: toast; erro: mensagem inline

### `SegurancaCard`

- Client Component — usa `createBrowserClient()` para acessar a sessão
- Campos: "Nova senha" + "Confirmar senha" (sem campo de senha atual)
- Validação Zod: min 8 chars, senhas iguais
- `supabase.auth.updateUser({ password: newPassword })`
- Reset do formulário após sucesso

### `SalaoCard` (admin only)

- Renderizado condicionalmente em `PerfilPage` se `profile.role === 'admin'`
- Campo: nome do salão (único campo editável na tabela `salons`)
- Server Action `update-salon`:
  1. Valida Zod
  2. Busca `profile.role` no servidor (não confia em prop do client)
  3. Se `role !== 'admin'` → retorna erro 403
  4. `salons.update({ name })` via service role client (RLS admin update policy também cobre)
- Mostra data de criação do salão como campo read-only

### `AssinaturaCard`

- Puramente informativo, sem ação de backend
- Exibe: "Plano Starter" (hardcoded), data de criação do salão formatada
- Botão "Gerenciar assinatura" → `href="mailto:suporte@lumy.com.br"` (placeholder)
- Badge "Em breve" ao lado do botão

---

## Formulários e validação

Arquivo: `features/perfil/schemas/perfil-schemas.ts`

```typescript
// updateProfileSchema — usado em update-profile Server Action
const updateProfileSchema = z.object({
  name: z.string().min(2).max(100),
  avatar_url: z.string().url().optional(),
});

// updateSalonSchema — usado em update-salon Server Action
const updateSalonSchema = z.object({
  name: z.string().min(2).max(200),
});

// changePasswordSchema — validação client-side em SegurancaCard
const changePasswordSchema = z.object({
  password: z.string().min(8),
  confirmPassword: z.string(),
}).refine(d => d.password === d.confirmPassword, {
  message: "Senhas não coincidem",
  path: ["confirmPassword"],
});
```

---

## Responsividade

Conforme `RESPONSIVIDADE.md`:

- **320px**: cards em coluna única, padding reduzido, avatar menor (64px → 48px)
- **768px**: layout padrão, cards full-width
- **1024px+**: cards com `max-w-2xl mx-auto` para não distorcer em telas largas
- Touch targets: todos os botões `min-h-11` (44px)
- Sem overflow horizontal

---

## Testes e validação

- RLS: verificar que `update-salon` falha para roles `professional` e `receptionist`
- Validação Zod deve rejeitar nome vazio, senha curta, URLs inválidas
- Upload de avatar: verificar path correto no Storage e URL pública
- Header link: verificar que click no avatar navega para `/perfil` em todos os breakpoints
- LogoutButton não deve ser afetado pelo link do perfil

---

## Dependências

- `react-hook-form` ✅ (já instalado)
- `zod` ✅ (já instalado)
- `@supabase/ssr` ✅ (já instalado)
- shadcn/ui: `Card`, `Input`, `Button`, `Label`, `Badge` ✅ (já instalados)
- Supabase Storage bucket `avatars` → criar via migration SQL (`storage.buckets` insert)

---

## Decisões de design

| Decisão | Motivação |
|---|---|
| Scroll único, sem tabs | Volume de conteúdo pequeno; tabs seriam YAGNI |
| E-mail read-only | Mudança de email no Supabase requer fluxo de confirmação complexo — fora de escopo |
| Senha sem "atual" | `auth.updateUser` não exige senha atual; sessão ativa é suficiente |
| Assinatura como placeholder | Sem infra de billing ainda; melhor que não existir |
| `avatar_url` em `profiles` | Evita join extra; dados do perfil ficam centralizados |
