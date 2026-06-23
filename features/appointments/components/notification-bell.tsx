"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Bell } from "lucide-react";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";

import { createBrowserClient } from "@/lib/supabase/browser";
import { usePendingRequests, PENDING_REQUESTS_KEY } from "../hooks/use-pending-requests";

function formatWhen(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function NotificationBell({ salonId }: { salonId: string }) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const queryClient = useQueryClient();
  const { data } = usePendingRequests(true);

  const count = data?.total ?? 0;
  const items = data?.appointments ?? [];

  // Realtime: novas solicitações (insert Pendente) e mudanças de status.
  useEffect(() => {
    const supabase = createBrowserClient();
    const channel = supabase
      .channel("appointments-notifications")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "appointments", filter: `salon_id=eq.${salonId}` },
        (payload: { eventType: string; new: Record<string, unknown> | null }) => {
          queryClient.invalidateQueries({ queryKey: PENDING_REQUESTS_KEY });
          queryClient.invalidateQueries({ queryKey: ["appointments"] });
          const next = payload.new as { status?: string } | null;
          if (payload.eventType === "INSERT" && next?.status === "Pendente") {
            toast("Nova solicitação de agendamento", {
              description: "Um cliente solicitou um horário. Confira na agenda.",
            });
          }
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [salonId, queryClient]);

  // Fechar ao clicar fora.
  useEffect(() => {
    if (!open) return;
    function onDocClick(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, [open]);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label="Solicitações de agendamento"
        className="relative inline-flex size-9 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted"
      >
        <Bell className="size-4" />
        {count > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex min-h-[18px] min-w-[18px] items-center justify-center rounded-full bg-primary px-1 text-[10px] font-semibold leading-none text-primary-foreground">
            {count > 9 ? "9+" : count}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 z-50 mt-2 w-80 max-w-[calc(100vw-2rem)] overflow-hidden rounded-xl border border-border bg-popover shadow-lg">
          <div className="border-b border-border px-4 py-3">
            <p className="text-sm font-semibold text-foreground">Solicitações de agendamento</p>
            <p className="text-xs text-muted-foreground">
              {count > 0 ? `${count} aguardando confirmação` : "Nenhuma solicitação pendente"}
            </p>
          </div>

          {items.length > 0 ? (
            <ul className="max-h-80 overflow-y-auto">
              {items.map((a) => (
                <li key={a.id} className="border-b border-border last:border-0 px-4 py-3">
                  <p className="text-sm font-medium text-foreground">{a.customer.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {a.service.name} · {a.employee.name}
                  </p>
                  <p className="mt-0.5 text-xs text-muted-foreground">{formatWhen(a.start_time)}</p>
                </li>
              ))}
            </ul>
          ) : (
            <div className="px-4 py-6 text-center text-xs text-muted-foreground">
              Sem solicitações no momento.
            </div>
          )}

          <Link
            href="/agenda"
            onClick={() => setOpen(false)}
            className="block border-t border-border px-4 py-3 text-center text-sm font-semibold text-primary transition-colors hover:bg-muted"
          >
            Ver na agenda
          </Link>
        </div>
      )}
    </div>
  );
}
