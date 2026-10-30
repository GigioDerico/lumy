"use client";

import { Calendar, Clock, Scissors, UserCircle } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { useServices } from "@/features/services";
import { DetailPopupActions } from "@/components/shared/detail-popup-actions";
import { hasDraftChanges, type DetailPopupMode } from "@/lib/detail-popup-edit-state";

import { toast } from "sonner";

import { useSalon } from "@/components/shared/salon-context";
import { useUpdateAppointment } from "../hooks/use-update-appointment";
import { useEmployeeOptions } from "../hooks/use-employee-options";
import { useConfirmAppointment } from "../hooks/use-confirm-appointment";
import { useCancelAppointment } from "../hooks/use-cancel-appointment";
import { buildBookingWhatsappUrl, buildRescheduleWhatsappUrl } from "../lib/whatsapp";
import type { AppointmentStatus, UpdateAppointmentPayload } from "../types";
import { CriarComandaButton } from "./criar-comanda-button";

type AppointmentDialogItem = {
  id: string;
  public_id: number;
  status: AppointmentStatus;
  start_time: string;
  end_time: string;
  notes?: string | null;
  customer: {
    name: string;
    phone: string | null;
  };
  service: {
    id: number;
    name: string;
    duration_minutes: number;
    price: number;
  };
  employee: {
    id: number;
    name: string;
  };
};

type AppointmentDetailsContentProps = {
  appointment: AppointmentDialogItem;
  canEdit: boolean;
  onDirtyChange: (dirty: boolean) => void;
  onClose: () => void;
  onSaved: () => void;
};

type AppointmentDraft = {
  date: string;
  time: string;
  service_id: number;
  employee_id: number;
  status: AppointmentStatus;
  notes: string;
};

const STATUS_OPTIONS: AppointmentStatus[] = [
  "Pendente",
  "Confirmado",
  "Finalizado",
  "Cancelado",
];

function formatDate(isoString: string): string {
  return new Date(isoString).toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: "America/Sao_Paulo",
  });
}

function formatTime(isoString: string): string {
  return new Date(isoString).toLocaleTimeString("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "America/Sao_Paulo",
  });
}

function getInputDate(isoString: string): string {
  return new Date(isoString).toLocaleDateString("sv", {
    timeZone: "America/Sao_Paulo",
  });
}

function getInputTime(isoString: string): string {
  return new Date(isoString).toLocaleTimeString("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "America/Sao_Paulo",
  });
}

function getUpdateAppointmentErrorMessage(errorCode?: string): string {
  switch (errorCode) {
    case "unauthorized":
      return "Faça login novamente para alterar o agendamento.";
    case "forbidden":
      return "Você não tem permissão para alterar este agendamento.";
    case "not_found":
      return "Agendamento não encontrado.";
    case "appointment_not_editable":
      return "Este agendamento não pode mais ser alterado.";
    case "invalid_status_transition":
      return "Transição de status inválida.";
    case "forbidden_field":
      return "Não foi permitido alterar esse campo.";
    case "appointment_conflict":
      return "Conflito de horário para o profissional selecionado.";
    case "service_not_found":
      return "Serviço selecionado não encontrado.";
    case "employee_not_found":
      return "Profissional selecionado não encontrado.";
    default:
      return "Não foi possível atualizar o agendamento.";
  }
}

function getInitialDraft(appointment: AppointmentDialogItem): AppointmentDraft {
  return {
    date: getInputDate(appointment.start_time),
    time: getInputTime(appointment.start_time),
    service_id: appointment.service.id,
    employee_id: appointment.employee.id,
    status: appointment.status,
    notes: appointment.notes ?? "",
  };
}

export function AppointmentDetailsContent({
  appointment,
  canEdit,
  onDirtyChange,
  onClose,
  onSaved,
}: AppointmentDetailsContentProps) {
  const [mode, setMode] = useState<DetailPopupMode>("view");
  const [draft, setDraft] = useState<AppointmentDraft>(() => getInitialDraft(appointment));
  const [error, setError] = useState<string | null>(null);
  const updateAppointment = useUpdateAppointment(appointment.id);
  const { salonName } = useSalon();
  const confirmAppointment = useConfirmAppointment();
  const cancelAppointment = useCancelAppointment();

  const servicesQuery = useServices({ page: 1, limit: 100 });
  const employeesQuery = useEmployeeOptions();

  const initialDraft = useMemo(() => getInitialDraft(appointment), [appointment]);
  const isDirty = mode === "edit" && hasDraftChanges(initialDraft, draft);

  useEffect(() => {
    onDirtyChange(isDirty);
  }, [isDirty, onDirtyChange]);

  useEffect(() => {
    setMode("view");
    setDraft(getInitialDraft(appointment));
    setError(null);
    onDirtyChange(false);
  }, [appointment, onDirtyChange]);

  function startEdit() {
    if (!canEdit) return;
    setMode("edit");
    setError(null);
  }

  function cancelEdit() {
    setDraft(initialDraft);
    setMode("view");
    setError(null);
    onDirtyChange(false);
  }

  function save() {
    const payload: UpdateAppointmentPayload = {};

    const startDateTime = new Date(`${draft.date}T${draft.time}`);
    if (Number.isNaN(startDateTime.getTime())) {
      setError("Data/hora inválida.");
      return;
    }
    const nextStartTimeIso = startDateTime.toISOString();

    if (draft.date !== initialDraft.date || draft.time !== initialDraft.time) {
      payload.start_time = nextStartTimeIso;
    }

    if (draft.service_id !== initialDraft.service_id) {
      payload.service_id = draft.service_id;
    }

    if (draft.employee_id !== initialDraft.employee_id) {
      payload.employee_id = draft.employee_id;
    }

    if (draft.status !== initialDraft.status) {
      payload.status = draft.status;
    }

    const nextNotes = draft.notes.trim();
    if (nextNotes !== initialDraft.notes.trim()) {
      payload.notes = nextNotes.length > 0 ? nextNotes : null;
    }

    if (Object.keys(payload).length === 0) {
      setError("Altere ao menos um campo antes de salvar.");
      return;
    }

    setError(null);
    updateAppointment.mutate(payload, {
      onSuccess: () => {
        onDirtyChange(false);
        onSaved();
      },
      onError: (mutationError) => {
        setError(
          getUpdateAppointmentErrorMessage(
            mutationError instanceof Error ? mutationError.message : undefined
          )
        );
      },
    });
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-3 rounded-xl border border-border/60 p-4">
        <p className="inline-flex items-center gap-1.5 text-sm font-semibold">
          <Calendar className="size-4 text-muted-foreground" />
          {formatDate(appointment.start_time)}
        </p>
        <p className="inline-flex items-center gap-1.5 text-sm">
          <Clock className="size-4 text-muted-foreground" />
          {formatTime(appointment.start_time)} - {formatTime(appointment.end_time)}
        </p>
        <p className="inline-flex items-center gap-1.5 text-sm">
          <Scissors className="size-4 text-muted-foreground" />
          {appointment.service.name} ({appointment.service.duration_minutes} min)
        </p>
        <p className="inline-flex items-center gap-1.5 text-sm">
          <UserCircle className="size-4 text-muted-foreground" />
          {appointment.employee.name}
        </p>
      </div>

      {mode === "view" ? (
        <div className="space-y-3 rounded-xl border border-border/60 p-4">
          <div>
            <p className="text-xs text-muted-foreground">Cliente</p>
            <p className="text-sm font-semibold">{appointment.customer.name}</p>
            {appointment.customer.phone && (
              <p className="text-xs text-muted-foreground">{appointment.customer.phone}</p>
            )}
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Status</p>
            <p className="text-sm font-semibold">{appointment.status}</p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Observações</p>
            <p className="text-sm">{appointment.notes || "Sem observações."}</p>
          </div>

          {canEdit && appointment.status === "Pendente" && (
            <div className="grid grid-cols-1 gap-2 pt-1 sm:grid-cols-2 lg:grid-cols-3">
              <button
                type="button"
                disabled={confirmAppointment.isPending}
                onClick={() => {
                  if (appointment.customer.phone) {
                    window.open(
                      buildBookingWhatsappUrl({
                        customerName: appointment.customer.name,
                        customerPhone: appointment.customer.phone,
                        salonName,
                        serviceName: appointment.service.name,
                        professionalName: appointment.employee.name,
                        startTime: appointment.start_time,
                        endTime: appointment.end_time,
                        price: appointment.service.price,
                      }),
                      "_blank",
                      "noopener,noreferrer"
                    );
                  }
                  confirmAppointment.mutate(appointment.public_id, {
                    onSuccess: () => onSaved(),
                    onError: () => toast.error("Não foi possível confirmar."),
                  });
                }}
                className="inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-[#25D366] px-3 text-center text-sm font-semibold text-white disabled:opacity-50"
              >
                Confirmar e enviar WhatsApp
              </button>
              <button
                type="button"
                disabled={confirmAppointment.isPending}
                onClick={() =>
                  confirmAppointment.mutate(appointment.public_id, {
                    onSuccess: () => onSaved(),
                    onError: () => toast.error("Não foi possível confirmar."),
                  })
                }
                className="inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-primary px-3 text-center text-sm font-semibold text-primary-foreground disabled:opacity-50"
              >
                Confirmar solicitação
              </button>
              <button
                type="button"
                disabled={cancelAppointment.isPending}
                onClick={() => {
                  if (appointment.customer.phone) {
                    window.open(
                      buildRescheduleWhatsappUrl({
                        customerName: appointment.customer.name,
                        customerPhone: appointment.customer.phone,
                        salonName,
                        serviceName: appointment.service.name,
                        startTime: appointment.start_time,
                      }),
                      "_blank",
                      "noopener,noreferrer"
                    );
                  }
                  cancelAppointment.mutate(appointment.public_id, {
                    onSuccess: () => onSaved(),
                    onError: () => toast.error("Não foi possível recusar."),
                  });
                }}
                className="inline-flex min-h-11 w-full items-center justify-center rounded-xl border border-border px-3 text-center text-sm font-semibold text-muted-foreground disabled:opacity-50 sm:col-span-2 lg:col-span-1"
              >
                Recusar e remarcar
              </button>
            </div>
          )}

          {appointment.status === "Confirmado" && appointment.customer.phone && (
            <a
              href={buildBookingWhatsappUrl({
                customerName: appointment.customer.name,
                customerPhone: appointment.customer.phone,
                salonName,
                serviceName: appointment.service.name,
                professionalName: appointment.employee.name,
                startTime: appointment.start_time,
                endTime: appointment.end_time,
                price: appointment.service.price,
              })}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-xl bg-[#25D366] px-3 text-sm font-semibold text-white"
            >
              Enviar confirmação no WhatsApp
            </a>
          )}
        </div>
      ) : (
        <div className="space-y-3 rounded-xl border border-border/60 p-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label htmlFor={`appointment-date-${appointment.id}`} className="text-sm font-medium">
                Data
              </label>
              <input
                id={`appointment-date-${appointment.id}`}
                type="date"
                value={draft.date}
                onChange={(event) => {
                  setDraft((prev) => ({ ...prev, date: event.target.value }));
                }}
                className="h-10 w-full rounded-xl border border-border/80 bg-card px-3 text-sm text-foreground shadow-sm outline-none focus-visible:border-primary/30 focus-visible:ring-2 focus-visible:ring-primary/20"
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor={`appointment-time-${appointment.id}`} className="text-sm font-medium">
                Hora
              </label>
              <input
                id={`appointment-time-${appointment.id}`}
                type="time"
                value={draft.time}
                onChange={(event) => {
                  setDraft((prev) => ({ ...prev, time: event.target.value }));
                }}
                className="h-10 w-full rounded-xl border border-border/80 bg-card px-3 text-sm text-foreground shadow-sm outline-none focus-visible:border-primary/30 focus-visible:ring-2 focus-visible:ring-primary/20"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor={`appointment-service-${appointment.id}`} className="text-sm font-medium">
              Serviço
            </label>
            <select
              id={`appointment-service-${appointment.id}`}
              value={String(draft.service_id)}
              onChange={(event) => {
                setDraft((prev) => ({ ...prev, service_id: Number(event.target.value) }));
              }}
              disabled={servicesQuery.isLoading}
              className="h-10 w-full rounded-xl border border-border/80 bg-card px-3 text-sm text-foreground shadow-sm outline-none focus-visible:border-primary/30 focus-visible:ring-2 focus-visible:ring-primary/20 disabled:opacity-60"
            >
              {(servicesQuery.data?.services ?? []).map((service) => (
                <option key={service.id} value={service.id}>
                  {service.name} ({service.duration_minutes} min){service.active ? "" : " - Inativo"}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor={`appointment-employee-${appointment.id}`} className="text-sm font-medium">
              Colaborador
            </label>
            <select
              id={`appointment-employee-${appointment.id}`}
              value={String(draft.employee_id)}
              onChange={(event) => {
                setDraft((prev) => ({ ...prev, employee_id: Number(event.target.value) }));
              }}
              disabled={employeesQuery.isLoading}
              className="h-10 w-full rounded-xl border border-border/80 bg-card px-3 text-sm text-foreground shadow-sm outline-none focus-visible:border-primary/30 focus-visible:ring-2 focus-visible:ring-primary/20 disabled:opacity-60"
            >
              {(employeesQuery.data?.employees ?? []).map((employee) => (
                <option key={employee.id} value={employee.id}>
                  {employee.name}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor={`appointment-status-${appointment.id}`} className="text-sm font-medium">
              Status
            </label>
            <select
              id={`appointment-status-${appointment.id}`}
              value={draft.status}
              onChange={(event) => {
                setDraft((prev) => ({ ...prev, status: event.target.value as AppointmentStatus }));
              }}
              className="h-10 w-full rounded-xl border border-border/80 bg-card px-3 text-sm text-foreground shadow-sm outline-none focus-visible:border-primary/30 focus-visible:ring-2 focus-visible:ring-primary/20"
            >
              {STATUS_OPTIONS.map((status) => (
                <option key={status} value={status}>
                  {status}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <label htmlFor={`appointment-notes-${appointment.id}`} className="text-sm font-medium">
              Observações
            </label>
            <textarea
              id={`appointment-notes-${appointment.id}`}
              value={draft.notes}
              onChange={(event) => {
                setDraft((prev) => ({ ...prev, notes: event.target.value }));
              }}
              className="min-h-24 w-full rounded-xl border border-border/80 bg-card px-4 py-2 text-sm text-foreground shadow-sm outline-none placeholder:text-muted-foreground/60 focus-visible:border-primary/30 focus-visible:ring-2 focus-visible:ring-primary/20"
              placeholder="Adicionar observações do agendamento"
            />
          </div>

          {(servicesQuery.isError || employeesQuery.isError) && (
            <p className="text-xs text-destructive">
              Não foi possível carregar opções de serviço/colaborador.
            </p>
          )}
        </div>
      )}

      {error && <p className="text-xs text-destructive">{error}</p>}

      <div className="flex justify-start">
        <CriarComandaButton
          appointmentId={appointment.id}
          appointmentStatus={appointment.status}
        />
      </div>

      <DetailPopupActions
        mode={mode}
        canEdit={canEdit}
        isSaving={updateAppointment.isPending}
        onClose={onClose}
        onEdit={startEdit}
        onCancelEdit={cancelEdit}
        onSave={save}
        permissionMessage="Você não tem permissão para editar este agendamento."
      />
    </div>
  );
}
