# Research: Gestão de Roles de Usuários

**Feature**: 043-user-roles-management  
**Date**: 2026-04-24

---

## 1. Mecanismo de Convite de Usuários

**Decision**: Usar `supabase.auth.admin.inviteUserByEmail(email, { data: { name, role, salon_id } })` via service_role key em Server Action.

**Rationale**: 
- Cria o usuário em `auth.users` imediatamente, retornando o `user.id` que pode ser usado para criar o perfil no mesmo fluxo.
- Supabase envia o email de convite automaticamente (sem necessidade de serviço de email separado).
- O link de convite expira em 24h (configurável no painel do Supabase via `OTP_EXPIRY`, padrão 3600s; deve ser ajustado para 86400s = 24h no projeto).
- Os dados extras (`name`, `role`, `salon_id`) ficam em `auth.users.raw_user_meta_data` e são recuperáveis no callback de auth se necessário.

**Alternatives considered**:
- Gerar token manual + email service custom: mais controle, mas maior complexidade e dependência extra sem ganho funcional imediato.
- Supabase Magic Link: inadequado para convite com role pré-definida.

---

## 2. Invalidação de Sessão ao Desativar Usuário

**Decision**: Ao desativar, chamar `supabase.auth.admin.updateUserById(userId, { ban_duration: '876600h' })` para banir o usuário no nível de auth + setar `is_active = false` na tabela `profiles`. Ao reativar, `ban_duration: 'none'` + `is_active = true`.

**Rationale**:
- `ban_duration` invalida imediatamente todos os tokens (access + refresh) do usuário banido — qualquer request autenticado retorna 401.
- O `is_active` no middleware serve como segunda camada de proteção e mantém o estado legível no banco.
- Alternativa `deleteUser` descartada: destrói o histórico de auth.

**Alternatives considered**:
- Apenas `is_active = false` sem ban: sessões ativas continuariam válidas até expirar (inaceitável para o requisito de revogação imediata).
- Management REST API `DELETE /auth/v1/admin/users/{id}/sessions`: não exposto no SDK JS, requer fetch manual — desnecessário com `ban_duration`.

---

## 3. Proteção de Último Admin

**Decision**: Validar no Server Action antes de executar update: `SELECT COUNT(*) FROM profiles WHERE salon_id = $salon_id AND role = 'admin' AND is_active = true AND user_id != $target_user_id`. Se COUNT = 0, rejeitar a operação com erro `LAST_ADMIN_PROTECTED`.

**Rationale**:
- Validação em application layer é mais simples e explícita que constraint de banco.
- Como Server Actions são chamados server-side (não bypassáveis por client), é suficientemente seguro.
- Opcional: adicionar constraint de banco via trigger para defesa em profundidade (deferred para fase de QA).

---

## 4. Políticas RLS para Gestão de Usuários pelo Admin

**Decision**: Adicionar duas novas policies na tabela `profiles`:

```sql
-- Admin pode ler todos os perfis do seu salon
CREATE POLICY "profiles: admin read salon"
  ON public.profiles FOR SELECT TO authenticated
  USING (
    salon_id IN (
      SELECT salon_id FROM public.profiles
      WHERE user_id = auth.uid() AND role = 'admin'
    )
  );

-- Admin pode atualizar role e is_active dos perfis do seu salon
CREATE POLICY "profiles: admin update salon"
  ON public.profiles FOR UPDATE TO authenticated
  USING (
    salon_id IN (
      SELECT salon_id FROM public.profiles
      WHERE user_id = auth.uid() AND role = 'admin'
    )
  )
  WITH CHECK (
    salon_id IN (
      SELECT salon_id FROM public.profiles
      WHERE user_id = auth.uid() AND role = 'admin'
    )
  );
```

**Rationale**:
- Policy de leitura própria já existe (`profiles: read own`) — nova policy é aditiva, não substitutiva.
- Admins precisam ler todos os usuários do salon para listar e gerenciar.
- A validação de "último admin" fica no Server Action; o banco não impede o update via RLS (complexidade desnecessária em RLS).

---

## 5. Acesso à Página de Usuários

**Decision**: Em `app/(dashboard)/usuarios/page.tsx` (RSC), chamar `getViewerRole()` e redirecionar para `/dashboard` se role !== 'admin'. O link no sidebar só aparece para admins (verificação client-side via `viewerRole` prop).

**Rationale**:
- Padrão já usado em outras páginas do dashboard (ex: `funcionarios/page.tsx`).
- Defense in depth: guard no RSC + link condicional no sidebar.

---

## 6. Fluxo de Reenvio de Convite

**Decision**: Server Action `resend-invite.ts` chama `supabase.auth.admin.inviteUserByEmail(email)` novamente no mesmo email. O Supabase reemite um novo token de convite e invalida o anterior.

**Rationale**: A API do Supabase permite reenvio simplesmente repetindo a chamada — sem necessidade de tabela de convites separada.

---

## 7. Criação do Perfil após Convite

**Decision**: Criar o registro em `profiles` **imediatamente** após `inviteUserByEmail`, usando o `user.id` retornado. O perfil é criado com `is_active = true` (o usuário pode fazer login assim que definir sua senha).

**Rationale**:
- Elimina a necessidade de trigger `on_auth_user_created` para criação de perfil (que existe atualmente para o fluxo de registro).
- O admin vê o novo usuário na lista imediatamente, com indicador visual de "convite pendente" (baseado em `last_sign_in_at IS NULL` de `auth.users` — não exposto diretamente, mas pode ser consultado via service_role).
- Alternativa (trigger on_auth_user_created): mais fragile — depende de `raw_user_meta_data` estar correto; descartada por falta de confiabilidade.
