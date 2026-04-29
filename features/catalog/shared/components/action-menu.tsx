// features/catalog/shared/components/action-menu.tsx
"use client";

import { useState, useRef, useEffect } from "react";
import { MoreVertical, Pencil, Trash2, Power } from "lucide-react";

interface ActionMenuProps {
  onEdit?: () => void;
  onDelete?: () => void;
  onToggleStatus?: () => void;
  isActive?: boolean;
}

export function ActionMenu({ onEdit, onDelete, onToggleStatus, isActive }: ActionMenuProps) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (ref.current && !ref.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="inline-flex size-8 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted"
      >
        <MoreVertical className="size-4" />
      </button>

      {open && (
        <div className="absolute right-0 z-50 mt-1 w-40 rounded-lg border border-border bg-card py-1 shadow-lg">
          {onEdit && (
            <button
              type="button"
              onClick={() => { onEdit(); setOpen(false); }}
              className="flex w-full items-center gap-2 px-3 py-2 text-sm text-foreground transition-colors hover:bg-muted"
            >
              <Pencil className="size-3.5" />
              Editar
            </button>
          )}
          {onToggleStatus && (
            <button
              type="button"
              onClick={() => { onToggleStatus(); setOpen(false); }}
              className="flex w-full items-center gap-2 px-3 py-2 text-sm text-foreground transition-colors hover:bg-muted"
            >
              <Power className="size-3.5" />
              {isActive ? "Desativar" : "Ativar"}
            </button>
          )}
          {onDelete && (
            <button
              type="button"
              onClick={() => { onDelete(); setOpen(false); }}
              className="flex w-full items-center gap-2 px-3 py-2 text-sm text-destructive transition-colors hover:bg-destructive/10"
            >
              <Trash2 className="size-3.5" />
              Excluir
            </button>
          )}
        </div>
      )}
    </div>
  );
}
