# User Soft Delete

## Goal
Permitir que admin exclua (soft delete) um usuário do salão, liberando o email para re-cadastro.

## Requirements
- Soft delete via `deleted_at` no profile
- Email alterado no Supabase Auth para `_deleted_<timestamp>_<original>` (libera email original)
- Employee vinculado também recebe soft delete
- Proteção: não pode deletar o último admin ativo
- UI: botão "Excluir" no EditUserDialog + modal de confirmação
- GET `/api/users` filtra `deleted_at IS NULL`
- Responsivo (mobile/tablet/desktop)

## Files

### Migration
- `supabase/migrations/XXX_add_deleted_at_to_profiles.sql` — adiciona coluna `deleted_at timestamptz`

### Server Action
- `features/users/actions/delete-user.ts` — nova action:
  1. Autentica admin
  2. Verifica profile existe no mesmo salon e não está deletado
  3. Verifica "último admin" (consulta count de admins ativos não deletados)
  4. Atualiza email no Supabase Auth: `_deleted_<timestamp>_<original>`
  5. `UPDATE profiles SET deleted_at = now() WHERE id = X`
  6. `UPDATE employees SET deleted_at = now() WHERE id = profile.employee_id` (se existir)

### UI
- `features/users/components/edit-user-dialog.tsx` — adiciona botão "Excluir" com variante destrutiva
- `features/users/components/delete-user-dialog.tsx` — novo modal de confirmação com texto explicativo

### API Fix
- `app/api/users/route.ts` — adiciona `.is("deleted_at", null)` na query de profiles

### Barrel Export
- `features/users/index.ts` — exporta `DeleteUserDialog` e tipos se necessário

## Edge Cases
- Usuário já deletado: retorna erro
- Último admin ativo: retorna erro "Não é possível excluir o último administrador"
- Employee já deletado: ignora (não tenta deletar de novo)
- Erro no Supabase Auth: rollback manual ou log de erro

## Responsiveness
- Modal de confirmação usa `Dialog` existente (já responsivo)
- Botão "Excluir" no EditUserDialog com touch target >= 44x44px
