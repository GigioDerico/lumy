"use client";

import { useState } from "react";
import { toast } from "sonner";

import { useSalon } from "@/components/shared/salon-context";
import { usePendingRequests } from "../hooks/use-pending-requests";
import { useConfirmAppointment } from "../hooks/use-confirm-appointment";
import { useCancelAppointment } from "../hooks/use-cancel-appointment";
import { buildBookingWhatsappUrl, buildRescheduleWhatsappUrl } from "../lib/whatsapp";
import type { AppointmentListItem } from "../types";

function formatWhen(iso: string): string {
  return new Date(iso).toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/**
 * Lista de solicitações pendentes com ações (Confirmar / Recusar) e, após
 * confirmar, botão de WhatsApp. Usado no dropdown do sino e no diálogo da Agenda.
 */
export function PendingRequestsPanel({ enabled = true }: { enabled?: boolean }) {
  const [confirmed, setConfirmed] = useState<AppointmentListItem[]>([]);
  const { salonName } = useSalon();
  const { data, isLoading } = usePendingRequests(enabled);
  const confirmAppointment = useConfirmAppointment();
  const cancelAppointment = useCancelAppointment();

  const items = data?.appointments ?? [];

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

  if (isLoading) {
    return <div className="px-4 py-6 text-center text-xs text-muted-foreground">Carregando...</div>;
  }

  if (items.length === 0 && confirmed.length === 0) {
    return (
      <div className="px-4 py-6 text-center text-xs text-muted-foreground">
        Nenhuma solicitação pendente.
      </div>
    );
  }

  return (
    <div className="divide-y divide-border">
      {confirmed.map((a) => (
        <div key={`c-${a.id}`} className="bg-green-50/60 px-4 py-3">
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

      {items.map((a) => (
        <div key={a.id} className="px-4 py-3">
          <p className="text-sm font-medium text-foreground">{a.customer.name}</p>
          <p className="text-xs text-muted-foreground">
            {a.service.name} · {a.employee.name}
          </p>
          <p className="mt-0.5 text-xs text-muted-foreground">{formatWhen(a.start_time)}</p>
          <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
            <button
              type="button"
              disabled={confirmAppointment.isPending}
              onClick={() =>
                confirmAppointment.mutate(a.public_id, {
                  onSuccess: () => setConfirmed((prev) => [a, ...prev]),
                  onError: () => toast.error("Não foi possível confirmar."),
                })
              }
              className="inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-primary px-3 text-center text-xs font-semibold text-primary-foreground disabled:opacity-50"
            >
              Confirmar
            </button>
            <button
              type="button"
              disabled={confirmAppointment.isPending}
              onClick={() => {
                if (a.customer.phone) {
                  window.open(
                    whatsappUrl(a),
                    "_blank",
                    "noopener,noreferrer"
                  );
                }
                confirmAppointment.mutate(a.public_id, {
                  onSuccess: () => setConfirmed((prev) => [a, ...prev]),
                  onError: () => toast.error("Não foi possível confirmar."),
                });
              }}
              className="inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-[#25D366] px-3 text-center text-xs font-semibold text-white disabled:opacity-50"
            >
              Confirmar e WhatsApp
            </button>
            <button
              type="button"
              disabled={cancelAppointment.isPending}
              onClick={() => {
                if (a.customer.phone) {
                  // abre no clique (gesto do usuário) para não cair no bloqueador de popup
                  window.open(
                    buildRescheduleWhatsappUrl({
                      customerName: a.customer.name,
                      customerPhone: a.customer.phone,
                      salonName,
                      serviceName: a.service.name,
                      startTime: a.start_time,
                    }),
                    "_blank",
                    "noopener,noreferrer"
                  );
                }
                cancelAppointment.mutate(a.public_id, {
                  onError: () => toast.error("Não foi possível recusar."),
                });
              }}
              className="inline-flex min-h-11 w-full items-center justify-center rounded-xl border border-border px-3 text-center text-xs font-semibold text-muted-foreground disabled:opacity-50 sm:col-span-2 lg:col-span-1"
            >
              Recusar e remarcar
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}
