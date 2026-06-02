"use client";

import { CreateUserDialog } from "@/features/users/components/create-user-dialog";

export function NewEmployeeDialog() {
  return (
    <CreateUserDialog
      triggerLabel="Novo Colaborador"
      title="Novo Colaborador"
      description="O colaborador receberá um e-mail com link de acesso válido por 24 horas."
    />
  );
}
