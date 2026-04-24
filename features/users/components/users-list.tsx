"use client";

import { useState } from "react";
import { Mail, MoreHorizontal, Users } from "lucide-react";

import { Skeleton } from "@/components/ui/skeleton";

import { resendInvite } from "../actions/resend-invite";
import { useUsers, useInvalidateUsers } from "../hooks/use-users";
import type { UserProfile } from "../types";
import { EditUserDialog } from "./edit-user-dialog";

const roleLabels: Record<string, string> = {
  admin: "Administrador",
  professional: "Profissional",
  receptionist: "Recepcionista",
};

const roleBadgeClass: Record<string, string> = {
  admin: "bg-primary/10 text-primary rounded-full px-2 py-0.5 text-xs font-semibold",
  professional:
    "bg-emerald-500/10 text-emerald-700 rounded-full px-2 py-0.5 text-xs font-semibold",
  receptionist: "bg-amber-500/10 text-amber-600 rounded-full px-2 py-0.5 text-xs font-semibold",
};

function UserRow({
  user,
  canEdit,
  onEdit,
}: {
  user: UserProfile;
  canEdit: boolean;
  onEdit: (user: UserProfile) => void;
}) {
  const invalidateUsers = useInvalidateUsers();
  const [resending, setResending] = useState(false);

  async function handleResendInvite() {
    setResending(true);
    await resendInvite(user.id);
    await invalidateUsers();
    setResending(false);
  }

  return (
    <li className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-muted/50 md:gap-4 md:px-6 md:py-4">
      <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
        {user.name.slice(0, 2).toUpperCase()}
      </span>

      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <p className="truncate text-sm font-semibold">{user.name}</p>
          {user.invite_pending && (
            <span className="shrink-0 rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">
              Convite pendente
            </span>
          )}
          {!user.is_active && (
            <span className="shrink-0 rounded-full bg-destructive/10 px-2 py-0.5 text-xs text-destructive">
              Inativo
            </span>
          )}
        </div>
        <p className="truncate text-xs text-muted-foreground">{user.email}</p>
      </div>

      <span className={`hidden shrink-0 sm:inline-flex ${roleBadgeClass[user.role]}`}>
        {roleLabels[user.role]}
      </span>

      {canEdit && (
        <div className="flex shrink-0 items-center gap-1">
          {user.invite_pending && (
            <button
              type="button"
              onClick={handleResendInvite}
              disabled={resending}
              title="Reenviar convite"
              className="inline-flex size-9 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted disabled:opacity-40"
            >
              <Mail className="size-4" />
            </button>
          )}
          <button
            type="button"
            onClick={() => onEdit(user)}
            title="Editar usuário"
            className="inline-flex size-9 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted"
          >
            <MoreHorizontal className="size-4" />
          </button>
        </div>
      )}
    </li>
  );
}

type UsersListProps = {
  canEdit: boolean;
};

export function UsersList({ canEdit }: UsersListProps) {
  const { data, isLoading, isError, refetch } = useUsers();
  const [editingUser, setEditingUser] = useState<UserProfile | null>(null);

  if (isLoading) {
    return (
      <ul className="divide-y divide-border/60 px-4 md:px-6">
        {[0, 1, 2].map((i) => (
          <li key={i} className="py-4">
            <Skeleton className="h-12 rounded-xl" />
          </li>
        ))}
      </ul>
    );
  }

  if (isError) {
    return (
      <div className="px-4 py-8 text-center md:px-6">
        <p className="text-sm text-destructive">Erro ao carregar usuários.</p>
        <button
          type="button"
          onClick={() => void refetch()}
          className="mt-2 text-xs text-primary underline"
        >
          Tentar novamente
        </button>
      </div>
    );
  }

  if (!data || data.users.length === 0) {
    return (
      <div className="mx-4 my-6 flex flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed border-border/50 bg-muted/20 py-10 text-muted-foreground md:mx-6">
        <span className="flex size-10 items-center justify-center rounded-full bg-muted">
          <Users className="size-5" />
        </span>
        <p className="text-sm">Nenhum usuário encontrado</p>
      </div>
    );
  }

  return (
    <>
      <ul className="divide-y divide-border/60">
        {data.users.map((user) => (
          <UserRow key={user.id} user={user} canEdit={canEdit} onEdit={setEditingUser} />
        ))}
      </ul>

      {editingUser && (
        <EditUserDialog
          user={editingUser}
          open={editingUser !== null}
          onOpenChange={(open) => {
            if (!open) setEditingUser(null);
          }}
        />
      )}
    </>
  );
}
