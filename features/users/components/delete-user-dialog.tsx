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
