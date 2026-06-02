"use client";

import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { KeyRound, Pencil, Trash2 } from "lucide-react";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { EditEmployeeDialog } from "@/features/employees";
import { maskPhone } from "@/lib/format-phone";

import { sendPasswordReset } from "../actions/send-password-reset";
import { updateUser } from "../actions/update-user";
import { useInvalidateUsers } from "../hooks/use-users";
import { deleteUser } from "../actions/delete-user";
import { DeleteUserDialog } from "./delete-user-dialog";
import type { UserProfile } from "../types";

const EditUserSchema = z.object({
  name: z.string().trim().min(3, "Nome deve ter ao menos 3 caracteres.").max(255),
  email: z.string().trim().toLowerCase().email("Informe um e-mail válido.").max(255),
  phone: z
    .string()
    .trim()
    .regex(/^\(?[1-9]{2}\)?\s?[2-9]\d{3,4}-?\d{4}$/, "Informe um telefone válido.")
    .optional()
    .or(z.literal("")),
  role: z.enum(["admin", "professional", "receptionist"]),
  is_active: z.boolean(),
});

type EditUserFormValues = z.infer<typeof EditUserSchema>;

const roleLabels: Record<string, string> = {
  admin: "Administrador",
  professional: "Profissional",
  receptionist: "Recepcionista",
};

const updateUserErrorMessages: Record<string, string> = {
  LAST_ADMIN_PROTECTED: "Não é possível rebaixar ou desativar o último administrador do studio.",
  EMAIL_ALREADY_EXISTS: "Este e-mail já está cadastrado.",
  VALIDATION_ERROR: "Revise os dados e tente novamente.",
  USER_NOT_FOUND: "Usuário não encontrado.",
  UNAUTHORIZED: "Você não tem permissão para editar usuários.",
  SERVER_ERROR: "Erro interno. Tente novamente.",
};

const passwordResetErrorMessages: Record<string, string> = {
  USER_NOT_FOUND: "Usuário não encontrado.",
  UNAUTHORIZED: "Você não tem permissão para enviar redefinição de senha.",
  RATE_LIMITED: "Limite de envio atingido. Aguarde alguns minutos antes de tentar novamente.",
  SERVER_ERROR: "Não foi possível enviar o link de nova senha agora.",
};

type EditUserDialogProps = {
  user: UserProfile;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

export function EditUserDialog({ user, open, onOpenChange }: EditUserDialogProps) {
  const invalidateUsers = useInvalidateUsers();
  const [confirmDeactivate, setConfirmDeactivate] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [isSendingPasswordReset, setIsSendingPasswordReset] = useState(false);
  const [passwordResetSent, setPasswordResetSent] = useState(false);
  const [isActiveValue, setIsActiveValue] = useState(user.is_active);

  const form = useForm<EditUserFormValues>({
    resolver: zodResolver(EditUserSchema),
    defaultValues: {
      name: user.name,
      email: user.email,
      phone: user.phone ?? "",
      role: user.role,
      is_active: user.is_active,
    },
  });

  const isDeactivating = user.is_active && !isActiveValue;

  const onSubmit = form.handleSubmit(async (values) => {
    if (isDeactivating && !confirmDeactivate) {
      setConfirmDeactivate(true);
      return;
    }

    form.clearErrors("root");

    const input: {
      name?: string;
      email?: string;
      phone?: string | null;
      role?: EditUserFormValues["role"];
      is_active?: boolean;
    } = {};
    if (values.name !== user.name) input.name = values.name;
    if (values.email !== user.email) input.email = values.email;
    if ((values.phone || null) !== user.phone) input.phone = values.phone || null;
    if (values.role !== user.role) input.role = values.role;
    if (values.is_active !== user.is_active) input.is_active = values.is_active;

    if (Object.keys(input).length === 0) {
      onOpenChange(false);
      return;
    }

    const result = await updateUser(user.id, input);

    if (!result.success) {
      setConfirmDeactivate(false);
      form.setError("root", {
        type: "server",
        message: updateUserErrorMessages[result.error] ?? updateUserErrorMessages.SERVER_ERROR,
      });
      return;
    }

    await invalidateUsers();
    setConfirmDeactivate(false);
    onOpenChange(false);
  });

  async function handleSendPasswordReset() {
    setIsSendingPasswordReset(true);
    setPasswordResetSent(false);
    form.clearErrors("root");

    const result = await sendPasswordReset(user.id);

    if (!result.success) {
      form.setError("root", {
        type: "server",
        message:
          passwordResetErrorMessages[result.error] ?? passwordResetErrorMessages.SERVER_ERROR,
      });
      setIsSendingPasswordReset(false);
      return;
    }

    setPasswordResetSent(true);
    setIsSendingPasswordReset(false);
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) {
          form.reset({
            name: user.name,
            email: user.email,
            phone: user.phone ?? "",
            role: user.role,
            is_active: user.is_active,
          });
          setConfirmDeactivate(false);
          setPasswordResetSent(false);
          setIsActiveValue(user.is_active);
          setIsDeleting(false);
          setShowDeleteConfirm(false);
          setDeleteError(null);
        }
        onOpenChange(next);
      }}
    >
      <DialogContent className="max-w-full sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Editar usuário</DialogTitle>
          <DialogDescription>{user.name} · {user.email}</DialogDescription>
        </DialogHeader>

        <form onSubmit={onSubmit} className="space-y-4" noValidate>
          <div className="space-y-2">
            <label htmlFor="edit-user-name" className="text-sm font-medium">
              Nome
            </label>
            <input
              id="edit-user-name"
              className="h-11 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40"
              autoComplete="name"
              {...form.register("name")}
            />
            {form.formState.errors.name ? (
              <p className="text-xs text-destructive">{form.formState.errors.name.message}</p>
            ) : null}
          </div>

          <div className="space-y-2">
            <label htmlFor="edit-user-email" className="text-sm font-medium">
              E-mail
            </label>
            <input
              id="edit-user-email"
              type="email"
              className="h-11 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40"
              autoComplete="email"
              {...form.register("email")}
            />
            {form.formState.errors.email ? (
              <p className="text-xs text-destructive">{form.formState.errors.email.message}</p>
            ) : null}
          </div>

          <div className="space-y-2">
            <label htmlFor="edit-user-phone" className="text-sm font-medium">
              Telefone
            </label>
            <input
              id="edit-user-phone"
              type="tel"
              inputMode="tel"
              className="h-11 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40"
              autoComplete="tel"
              placeholder="(11) 99999-8888"
              {...form.register("phone")}
              onChange={(e) =>
                form.setValue("phone", maskPhone(e.target.value), {
                  shouldValidate: true,
                  shouldDirty: true,
                })
              }
            />
            {form.formState.errors.phone ? (
              <p className="text-xs text-destructive">{form.formState.errors.phone.message}</p>
            ) : null}
          </div>

          <div className="space-y-2">
            <label htmlFor="edit-role" className="text-sm font-medium">
              Função
            </label>
            <select
              id="edit-role"
              className="h-11 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40"
              {...form.register("role")}
            >
              {Object.entries(roleLabels).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center justify-between rounded-lg border border-border p-4">
            <div>
              <p className="text-sm font-medium">Conta ativa</p>
              <p className="text-xs text-muted-foreground">
                Usuários inativos não conseguem fazer login
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={isActiveValue}
              onClick={() => {
                const nextValue = !isActiveValue;
                setIsActiveValue(nextValue);
                form.setValue("is_active", nextValue, { shouldDirty: true });
              }}
              className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors focus:outline-none focus:ring-2 focus:ring-primary/40 ${
                isActiveValue ? "bg-primary" : "bg-muted-foreground/30"
              }`}
            >
              <span
                className={`pointer-events-none inline-block size-5 rounded-full bg-white shadow-sm transition-transform ${
                  isActiveValue ? "translate-x-5" : "translate-x-0"
                }`}
              />
            </button>
          </div>

          {isDeactivating && confirmDeactivate && (
            <div className="rounded-lg bg-amber-500/10 px-3 py-2 text-sm text-amber-700">
              Isso encerrará a sessão ativa do usuário imediatamente. Confirme para continuar.
            </div>
          )}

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

          {form.formState.errors.root && (
            <p className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
              {form.formState.errors.root.message}
            </p>
          )}

          <div className="flex justify-end gap-3 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                form.reset({
                  name: user.name,
                  email: user.email,
                  phone: user.phone ?? "",
                  role: user.role,
                  is_active: user.is_active,
                });
                setConfirmDeactivate(false);
                setIsActiveValue(user.is_active);
                onOpenChange(false);
              }}
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              disabled={form.formState.isSubmitting}
              variant={isDeactivating && confirmDeactivate ? "destructive" : "default"}
            >
              {form.formState.isSubmitting
                ? "Salvando..."
                : isDeactivating && confirmDeactivate
                  ? "Confirmar desativação"
                  : "Salvar"}
            </Button>
          </div>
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
      </DialogContent>
    </Dialog>
  );
}
