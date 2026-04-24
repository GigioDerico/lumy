"use client";

import { CreateUserDialog } from "./create-user-dialog";
import { UsersList } from "./users-list";

type UsersManagementProps = {
  viewerRole: "admin" | "professional" | "receptionist" | null;
};

export function UsersManagement({ viewerRole }: UsersManagementProps) {
  const canEdit = viewerRole === "admin";

  return (
    <div className="rounded-2xl border border-border/60 bg-card shadow-sm">
      <div className="flex flex-col gap-3 border-b border-border/60 px-4 py-4 sm:flex-row sm:items-center sm:justify-between md:px-6 md:py-5">
        <h2 className="text-lg font-semibold">Usuários do Studio</h2>
        {canEdit && <CreateUserDialog />}
      </div>

      <UsersList canEdit={canEdit} />
    </div>
  );
}
