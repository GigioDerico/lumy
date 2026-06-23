"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Bell } from "lucide-react";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";

import { createBrowserClient } from "@/lib/supabase/browser";
import { useSalon } from "@/components/shared/salon-context";
import { usePendingRequests, PENDING_REQUESTS_KEY } from "../hooks/use-pending-requests";
import { useConfirmAppointment } from "../hooks/use-confirm-appointment";
import { useCancelAppointment } from "../hooks/use-cancel-appointment";
import { buildBookingWhatsappUrl } from "../lib/whatsapp";
import type { AppointmentListItem } from "../types";

function formatWhen(iso: string): string {
  return new Date(iso).toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function NotificationBell({ salonId }: { salonId: string }) {
  const [open, setOpen] = useState(false);
  const [confirmed, setConfirmed] = useState<AppointmentListItem[]>([]);
  const containerRef = useRef<HTMLDivElement>(null);
  const queryClient = useQueryClient();
  const { salonName } = useSalon();
  const { data } = usePendingRequests(true);
  const confirmAppointment = useConfirmAppointment();
  const cancelAppointment = useCancelAppointment();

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

  function whatsappUrl(item: AppointmentListItem): string {
    return buildBookingWhatsappUrl({
      customerName: item.customer.name,
      customerPhone: item.customer.phone ?? "",
      salonName,
      serviceName: item.service.name,
      professionalName: item.employee.name,
      startTime: item.start_time,
      endTime: item.end_time,
      price: item.service.price,
    });
  }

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

          <div className="max-h-96 overflow-y-auto">
            {confirmed.map((a) => (
              <div key={`c-${a.id}`} className="border-b border-border bg-green-50/60 px-4 py-3">
                <p className="text-sm font-medium text-foreground">{a.customer.name}</p>
                <p className="text-xs text-muted-foreground">
                  {a.service.name} · {a.employee.name} · {formatWhen(a.start_time)}
                </p>
                <p className="mt-0.5 text-xs font-medium text-green-700">Confirmado ✅</p>
                {a.customer.phone ? (
                  <a
                    href={whatsappUrl(a)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-2 inline-flex min-h-9 items-center justify-center gap-2 rounded-full bg-[#25D366] px-4 text-xs font-semibold text-white"
                  >
                    Enviar WhatsApp
                  </a>
                ) : (
                  <p className="mt-2 text-xs text-muted-foreground">Cliente sem telefone.</p>
                )}
              </div>
            ))}

            {items.length > 0 ? (
              items.map((a) => (
                <div key={a.id} className="border-b border-border last:border-0 px-4 py-3">
                  <p className="text-sm font-medium text-foreground">{a.customer.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {a.service.name} · {a.employee.name}
                  </p>
                  <p className="mt-0.5 text-xs text-muted-foreground">{formatWhen(a.start_time)}</p>
                  <div className="mt-2 flex gap-2">
                    <button
                      type="button"
                      disabled={confirmAppointment.isPending}
                      onClick={() =>
                        confirmAppointment.mutate(a.public_id, {
                          onSuccess: () => setConfirmed((prev) => [a, ...prev]),
                          onError: () => toast.error("Não foi possível confirmar."),
                        })
                      }
                      className="inline-flex min-h-9 flex-1 items-center justify-center rounded-full bg-primary px-3 text-xs font-semibold text-primary-foreground disabled:opacity-50"
                    >
                      Confirmar
                    </button>
                    <button
                      type="button"
                      disabled={cancelAppointment.isPending}
                      onClick={() =>
                        cancelAppointment.mutate(a.public_id, {
                          onError: () => toast.error("Não foi possível recusar."),
                        })
                      }
                      className="inline-flex min-h-9 flex-1 items-center justify-center rounded-full border border-border px-3 text-xs font-semibold text-muted-foreground disabled:opacity-50"
                    >
                      Recusar
                    </button>
                  </div>
                </div>
              ))
            ) : confirmed.length === 0 ? (
              <div className="px-4 py-6 text-center text-xs text-muted-foreground">
                Sem solicitações no momento.
              </div>
            ) : null}
          </div>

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
