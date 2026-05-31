# User Soft Delete Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Permitir que admin faça soft delete de usuários do salão, alterando o email no Supabase Auth para liberar reuso e soft-deletando também o employee vinculado.

**Architecture:** Migration adiciona `deleted_at` no profiles. Nova server action `deleteUser` valida permissão, protege último admin, altera email no Auth, seta `deleted_at` no profile e employee. UI: botão "Excluir" no EditUserDialog + modal de confirmação. API GET filtra `deleted_at IS NULL`.

**Tech Stack:** Next.js server actions, Supabase Auth admin API, React Hook Form, TanStack Query, Tailwind CSS

---

### Task 1: Migration — adicionar `deleted_at` ao profiles

**Files:**
- Create: `supabase/migrations/20260531000004_add_deleted_at_to_profiles.sql`

- [ ] **Step 1: Criar migration**

```sql
-- Add soft delete support to profiles
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS deleted_at timestamptz;
```

- [ ] **Step 2: Commit**

```bash
git add supabase/migrations/20260531000004_add_deleted_at_to_profiles.sql
git commit -m "feat: add deleted_at column to profiles"
```

---

### Task 2: Atualizar tipos com `DeleteUserError`

**Files:**
- Modify: `features/users/types.ts`

- [ ] **Step 1: Adicionar `DeleteUserError` type**

Adicionar após a linha 54 (`| "SERVER_ERROR";` — fechamento de `UpdateUserError`) em `features/users/types.ts`:

```typescript
export type DeleteUserError =
  | "USER_NOT_FOUND"
  | "LAST_ADMIN_PROTECTED"
  | "UNAUTHORIZED"
  | "SERVER_ERROR";
```

- [ ] **Step 2: Commit**

```bash
git add features/users/types.ts
git commit -m "feat: add DeleteUserError type"
```

---

### Task 3: Server Action `deleteUser`

**Files:**
- Create: `features/users/actions/delete-user.ts`

- [ ] **Step 1: Criar a action**

```typescript
"use server";

import { createServerClient, createServiceRoleClient } from "@/lib/supabase/server";
import type { ActionResult, DeleteUserError } from "../types";

export async function deleteUser(
  publicId: number
): Promise<ActionResult<DeleteUserError>> {
  const supabase = await createServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, error: "UNAUTHORIZED" };
  }

  const { data: viewerProfile } = await supabase
    .from("profiles")
    .select("role, salon_id, is_active")
    .eq("user_id", user.id)
    .maybeSingle<{ role: string; salon_id: string; is_active: boolean }>();

  if (!viewerProfile?.is_active || viewerProfile.role !== "admin") {
    return { success: false, error: "UNAUTHORIZED" };
  }

  const salonId = viewerProfile.salon_id;
  const serviceRole = createServiceRoleClient();

  const { data: targetProfile } = await serviceRole
    .from("profiles")
    .select("user_id, role, is_active, deleted_at")
    .eq("salon_id", salonId)
    .eq("public_id", publicId)
    .is("deleted_at", null)
    .maybeSingle<{
      user_id: string;
      role: string;
      is_active: boolean;
      deleted_at: string | null;
    }>();

  if (!targetProfile) {
    return { success: false, error: "USER_NOT_FOUND" };
  }

  // Protect last active admin
  if (targetProfile.role === "admin" && targetProfile.is_active) {
    const { count } = await serviceRole
      .from("profiles")
      .select("user_id", { count: "exact", head: true })
      .eq("salon_id", salonId)
      .eq("role", "admin")
      .eq("is_active", true)
      .is("deleted_at", null)
      .neq("user_id", targetProfile.user_id);

    if ((count ?? 0) === 0) {
      return { success: false, error: "LAST_ADMIN_PROTECTED" };
    }
  }

  const now = new Date();
  const timestamp = now.getTime();

  // Get current auth email to generate new one
  const { data: authUser } = await serviceRole.auth.admin.getUserById(
    targetProfile.user_id
  );

  const currentEmail = authUser?.user?.email;

  if (currentEmail) {
    const deletedEmail = `_deleted_${timestamp}_${currentEmail}`;

    const { error: emailError } = await serviceRole.auth.admin.updateUserById(
      targetProfile.user_id,
      { email: deletedEmail }
    );

    if (emailError) {
      console.error("Failed to update auth user email for delete", emailError);
      return { success: false, error: "SERVER_ERROR" };
    }
  }

  // Soft delete profile
  const { error: profileError } = await serviceRole
    .from("profiles")
    .update({ deleted_at: now.toISOString() })
    .eq("salon_id", salonId)
    .eq("public_id", publicId)
    .is("deleted_at", null);

  if (profileError) {
    console.error("Failed to soft delete profile", profileError);
    return { success: false, error: "SERVER_ERROR" };
  }

  // Soft delete linked employee
  const { error: employeeError } = await serviceRole
    .from("employees")
    .update({ deleted_at: now.toISOString() })
    .eq("salon_id", salonId)
    .eq("user_id", targetProfile.user_id)
    .is("deleted_at", null);

  if (employeeError) {
    console.error("Failed to soft delete linked employee", employeeError);
    // Non-critical — profile already deleted
  }

  return { success: true };
}
```

- [ ] **Step 2: Commit**

```bash
git add features/users/actions/delete-user.ts
git commit -m "feat: add deleteUser server action with soft delete, email release, and last admin protection"
```

---

### Task 4: Criar `DeleteUserDialog` component

**Files:**
- Create: `features/users/components/delete-user-dialog.tsx`

- [ ] **Step 1: Criar componente de confirmação**

```typescript
"use client";

import { AlertTriangle } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

import type { UserProfile } from "../types";

const deleteUserErrorMessages: Record<string, string> = {
  USER_NOT_FOUND: "Usuário não encontrado ou já foi excluído.",
  LAST_ADMIN_PROTECTED: "Não é possível excluir o último administrador do studio.",
  UNAUTHORIZED: "Você não tem permissão para excluir usuários.",
  SERVER_ERROR: "Erro interno. Tente novamente.",
};

type DeleteUserDialogProps = {
  user: UserProfile;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => Promise<void>;
  isDeleting: boolean;
  error: string | null;
};

export function DeleteUserDialog({
  user,
  open,
  onOpenChange,
  onConfirm,
  isDeleting,
  error,
}: DeleteUserDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-full sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <AlertTriangle className="size-5 text-destructive" />
            Excluir usuário
          </DialogTitle>
          <DialogDescription>
            Tem certeza que deseja excluir <strong>{user.name}</strong>?
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="rounded-lg bg-destructive/10 px-4 py-3">
            <p className="text-sm text-destructive font-medium">Esta ação não pode ser desfeita.</p>
            <ul className="mt-2 list-inside list-disc space-y-1 text-sm text-muted-foreground">
              <li>O usuário perderá acesso ao sistema imediatamente.</li>
              <li>O e-mail <strong>{user.email}</strong> será liberado para novo cadastro.</li>
              <li>Os dados do colaborador vinculado também serão removidos.</li>
            </ul>
          </div>

          {error && (
            <p className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
              {deleteUserErrorMessages[error] ?? deleteUserErrorMessages.SERVER_ERROR}
            </p>
          )}

          <div className="flex justify-end gap-3">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={isDeleting}
              className="min-h-[44px] min-w-[44px]"
            >
              Cancelar
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={onConfirm}
              disabled={isDeleting}
              className="min-h-[44px] min-w-[44px]"
            >
              {isDeleting ? "Excluindo..." : "Sim, excluir usuário"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
```

- [ ] **Step 2: Commit**

```bash
git add features/users/components/delete-user-dialog.tsx
git commit -m "feat: add DeleteUserDialog confirmation component"
```

---

### Task 5: Adicionar botão Excluir no EditUserDialog

**Files:**
- Modify: `features/users/components/edit-user-dialog.tsx`

- [ ] **Step 1: Adicionar imports e estado**

Adicionar no topo do arquivo, após a linha 5 (`import { KeyRound, Pencil } from "lucide-react";`):

```typescript
import { Trash2 } from "lucide-react";
```

Adicionar após a linha 21 (`import { useInvalidateUsers } from "../hooks/use-users";`):

```typescript
import { deleteUser } from "../actions/delete-user";
import { DeleteUserDialog } from "./delete-user-dialog";
```

- [ ] **Step 2: Adicionar estado de delete no componente**

Substituir a linha 69:

```typescript
  const [confirmDeactivate, setConfirmDeactivate] = useState(false);
```

Por:

```typescript
  const [confirmDeactivate, setConfirmDeactivate] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
```

- [ ] **Step 3: Adicionar handler de delete e botão na seção de ações**

Substituir o bloco da seção de ações (linhas 274-316) por:

```typescript
          <div className="space-y-3 rounded-lg border border-border p-4">
            <div>
              <p className="text-sm font-medium">Ações do usuário</p>
              <p className="text-xs text-muted-foreground">
                Envie acesso, ajuste o cadastro ou remova o usuário.
              </p>
            </div>

            <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
              <Button
                type="button"
                variant="outline"
                onClick={handleSendPasswordReset}
                disabled={isSendingPasswordReset}
                className="h-11 justify-start gap-2"
              >
                <KeyRound className="size-4" />
                {isSendingPasswordReset ? "Enviando..." : "Enviar nova senha"}
              </Button>

              {user.employee ? (
                <EditEmployeeDialog
                  employee={user.employee}
                  trigger={
                    <Button
                      type="button"
                      variant="outline"
                      className="h-11 justify-start gap-2"
                    >
                      <Pencil className="size-4" />
                      Editar dados do colaborador
                    </Button>
                  }
                />
              ) : null}

              <Button
                type="button"
                variant="destructive"
                size="sm"
                className="h-11 justify-start gap-2 min-h-[44px] min-w-[44px]"
                onClick={() => {
                  setDeleteError(null);
                  setShowDeleteConfirm(true);
                }}
              >
                <Trash2 className="size-4" />
                Excluir usuário
              </Button>
            </div>

            {passwordResetSent ? (
              <p className="text-xs text-primary">
                Link de nova senha enviado para {user.email}.
              </p>
            ) : null}
          </div>
```

- [ ] **Step 4: Adicionar DeleteUserDialog no JSX**

Adicionar antes do `</>` de fechamento do componente (após a linha 355, antes do `</form>`), o `</DialogContent>` esta na linha 356 e `</Dialog>` na 358. Adicionar antes do fechamento do DialogContent:

Substituir a linha 355 (`        </form>`) por:

```typescript
        </form>

        <DeleteUserDialog
          user={user}
          open={showDeleteConfirm}
          onOpenChange={(next) => {
            setShowDeleteConfirm(next);
            if (!next) setDeleteError(null);
          }}
          isDeleting={isDeleting}
          error={deleteError}
          onConfirm={async () => {
            setIsDeleting(true);
            setDeleteError(null);

            const result = await deleteUser(user.id);

            if (!result.success) {
              setDeleteError(result.error);
              setIsDeleting(false);
              return;
            }

            await invalidateUsers();
            setIsDeleting(false);
            setShowDeleteConfirm(false);
            onOpenChange(false);
          }}
        />
```

- [ ] **Step 5: Commit**

```bash
git add features/users/components/edit-user-dialog.tsx
git commit -m "feat: add delete user button and confirmation flow to EditUserDialog"
```

---

### Task 6: Filtrar `deleted_at IS NULL` na API GET `/api/users`

**Files:**
- Modify: `app/api/users/route.ts`

- [ ] **Step 1: Adicionar filtro na query de profiles**

Substituir as linhas 47-52:

```typescript
  const { data: profiles, error: profilesError } = await serviceRole
    .from("profiles")
    .select("public_id, name, phone, role, is_active, user_id, created_at")
    .eq("salon_id", viewerProfile.salon_id)
    .order("created_at", { ascending: true })
    .returns<ProfileRow[]>();
```

Por:

```typescript
  const { data: profiles, error: profilesError } = await serviceRole
    .from("profiles")
    .select("public_id, name, phone, role, is_active, user_id, created_at")
    .eq("salon_id", viewerProfile.salon_id)
    .is("deleted_at", null)
    .order("created_at", { ascending: true })
    .returns<ProfileRow[]>();
```

- [ ] **Step 2: Commit**

```bash
git add app/api/users/route.ts
git commit -m "feat: filter deleted users from GET /api/users"
```

---

### Task 7: Atualizar barrel export

**Files:**
- Modify: `features/users/index.ts`

- [ ] **Step 1: Exportar novos tipos e componente**

Substituir o conteúdo do arquivo por:

```typescript
export { UsersManagement } from "./components/users-management";
export { DeleteUserDialog } from "./components/delete-user-dialog";
export type { UserProfile, UserRole, CreateUserInput, UpdateUserInput, DeleteUserError } from "./types";
```

- [ ] **Step 2: Commit**

```bash
git add features/users/index.ts
git commit -m "feat: export DeleteUserDialog and DeleteUserError types"
```

---

### Task 8: Verificação final

- [ ] **Step 1: Rodar lint**

```bash
npx next lint
```

- [ ] **Step 2: Verificar build**

```bash
npx next build
```

- [ ] **Step 3: Validar checklist de responsividade**

Aplicar checklist do RESPONSIVIDADE.md:
- Modal usa `max-w-full sm:max-w-md` (já responsivo, herdado do Dialog existente)
- Botão "Excluir" tem `min-h-[44px] min-w-[44px]` (touch target >= 44x44px)
- Sem overflow horizontal
