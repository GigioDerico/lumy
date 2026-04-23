"use client";

import { Button } from "@/components/ui/button";

type DetailPopupMode = "view" | "edit";

type DetailPopupActionsProps = {
  mode: DetailPopupMode;
  canEdit: boolean;
  isSaving: boolean;
  onClose: () => void;
  onEdit: () => void;
  onCancelEdit: () => void;
  onSave: () => void;
  permissionMessage?: string | null;
};

export function DetailPopupActions({
  mode,
  canEdit,
  isSaving,
  onClose,
  onEdit,
  onCancelEdit,
  onSave,
  permissionMessage,
}: DetailPopupActionsProps) {
  if (mode === "view") {
    return (
      <div className="space-y-2 pt-4">
        <div className="flex flex-wrap justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose}>
            Fechar
          </Button>
          <Button type="button" onClick={onEdit} disabled={!canEdit}>
            Editar
          </Button>
        </div>
        {!canEdit && permissionMessage && (
          <p className="text-right text-xs text-muted-foreground">{permissionMessage}</p>
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-wrap justify-end gap-2 pt-4">
      <Button type="button" variant="ghost" onClick={onCancelEdit} disabled={isSaving}>
        Cancelar
      </Button>
      <Button type="button" onClick={onSave} disabled={isSaving}>
        {isSaving ? "Salvando..." : "Salvar"}
      </Button>
    </div>
  );
}
