# Research: Registro de Novo Usuário

**Branch**: `002-user-registration` | **Date**: 2026-04-19

## Decisão 1: Provedor de autenticação para registro

**Decision**: Supabase Auth `signUp({ email, password, options: { data: { name } } })`  
**Rationale**: Mandatado pela Constitution. O Supabase Auth gerencia hash de senha, unicidade de e-mail e verificação de e-mail (quando ativada). O campo `name` é armazenado em `auth.users.raw_user_meta_data` e copiado para `profiles` pela RPC.  
**Alternatives considered**: Custom `INSERT` com bcrypt (proibido pela Constitution); Auth.js/NextAuth (duplica Supabase Auth).

---

## Decisão 2: Atomicidade — usuário + salão + perfil

**Decision**: Supabase RPC `register_salon_admin(p_name, p_salon_name, p_user_id)` executada com `service_role` após `signUp` bem-sucedido  
**Rationale**: `signUp` cria o `auth.user` primeiro (Supabase não permite fazer isso dentro de uma transação SQL iniciada pelo cliente). A RPC cria `salon` + `profile` em uma única transação. Se a RPC falhar, a Server Action chama `supabase.auth.admin.deleteUser(userId)` para reverter — garantindo que nunca exista `auth.user` sem salão.  
**Alternatives considered**: Two-phase sem rollback (viola invariante multi-tenant); Supabase trigger em `auth.users` insert (difícil de testar, parâmetros limitados, sem `salon_name`).

---

## Decisão 3: Validação de força de senha

**Decision**: Zod `z.string().regex(...)` com regex composta (maiúscula + minúscula + número + especial) no schema `register.schema.ts`, compartilhado entre Server Action e form  
**Rationale**: Mesmo padrão da feature 001 (schema compartilhado). A validação client-side via `zodResolver` dá feedback imediato; a server-side garante segurança mesmo sem JavaScript.  
**Alternatives considered**: Validação apenas client-side (contornável); biblioteca `zxcvbn` (overkill para requisitos explícitos de composição).

---

## Decisão 4: Campos do formulário de registro

**Decision**: `name` (dono), `email`, `password`, `confirm_password`, `salon_name`  
**Rationale**: O spec define "dados básicos do salão" — nome do salão é o mínimo necessário para criar o tenant. `confirm_password` é UX padrão para evitar erros de digitação. Outros campos do salão (endereço, telefone) pertencem ao onboarding pós-registro.  
**Alternatives considered**: Formulário mais longo com endereço/CNPJ (adiado para onboarding); sem `confirm_password` (pior UX para campo sensível).

---

## Decisão 5: Componentes de UI

**Decision**: shadcn/ui Input, Button, Label, Form (react-hook-form integration) com tokens do Lumy Design System aplicados via Tailwind CSS custom theme  
**Rationale**: Instrução explícita do usuário: "sempre planejar com base no lumy-design-system". Tokens: Plum `#6F2D5C` como primary, Rose `#E96A8D` como accent, Cream `#FAF7F5` como background, Inter como fonte. Os componentes shadcn/ui em `components/ui/` já devem ter esses tokens configurados via `globals.css`.  
**Alternatives considered**: HTML nativo (sem consistência com design system); componentes custom sem shadcn (duplicação desnecessária).

---

## Decisão 6: Redirecionamento pós-registro

**Decision**: Após registro bem-sucedido → redirecionar para `/dashboard` (admin sempre vai para dashboard)  
**Rationale**: O único papel do auto-registro é `admin`. Conforme decisão da feature 001, admin → `/dashboard`. Consistência de UX.  
**Alternatives considered**: Redirecionar para `/onboarding` (features futuras de onboarding de salão podem interceptar `/dashboard` com wizard).
