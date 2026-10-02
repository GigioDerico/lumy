"use client";

import { useTransition } from "react";
import { Loader2, LogOut } from "lucide-react";

import { cn } from "@/lib/utils";

import { logout } from "../actions/logout";

type LogoutButtonProps = {
  className?: string;
};

export function LogoutButton({ className }: LogoutButtonProps) {
  const [isPending, startTransition] = useTransition();

  return (
    <button
      type="button"
      disabled={isPending}
      onClick={() => {
        startTransition(() => {
          void logout();
        });
      }}
      className={cn(
        "inline-flex h-11 items-center gap-2 rounded-full px-3 text-xs font-semibold text-muted-foreground transition-colors hover:bg-highlight hover:text-primary disabled:opacity-60",
        className
      )}
    >
      {isPending ? <Loader2 className="size-3.5 animate-spin" /> : <LogOut className="size-3.5" />}
      {isPending ? "Saindo…" : "Sair"}
    </button>
  );
}
