"use client";

import {
  Calendar,
  Clock,
  Scissors,
  UserCircle,
} from "lucide-react";
import { useMemo, useState } from "react";

import { DiscardChangesAlert } from "@/components/shared/discard-changes-alert";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";

import {
  APPOINTMENTS_TIME_ZONE,
  formatDateShort,
  formatTimeFromIso,
  formatWeekdayShort,
  getDateKeyFromIso,
  getRangeDateStrings,
  getWeekdayIndexMonday,
} from "../lib/calendar-period";
import type {
  CalendarAppointmentItem,
  CalendarGranularity,
  CalendarRange,
  AppointmentStatus,
} from "../types";
import { AppointmentDetailsContent } from "./appointment-details-content";

const statusItemClass: Record<AppointmentStatus, string> = {
  Confirmado:
    "border-emerald-300 bg-emerald-100 text-emerald-800",
  Pendente:
    "border-amber-300 bg-amber-100/70 text-amber-700",
  Finalizado:
    "border-emerald-300 bg-emerald-100/70 text-emerald-700",
  Cancelado:
    "border-red-300 bg-red-100/70 text-red-700",
};

const weekDayHeaders = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sab", "Dom"];

type AppointmentsCalendarViewProps = {
  appointments: CalendarAppointmentItem[];
  view: CalendarGranularity;
  range: CalendarRange;
  canEdit: boolean;
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
};

function formatDateFromIso(isoString: string): string {
  return new Date(isoString).toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: APPOINTMENTS_TIME_ZONE,
  });
}

function CalendarAppointmentTrigger({
  appointment,
  canEdit,
}: {
  appointment: CalendarAppointmentItem;
  canEdit: boolean;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [isDiscardAlertOpen, setIsDiscardAlertOpen] = useState(false);

  function handleDialogOpenChange(nextOpen: boolean) {
    if (!nextOpen && hasUnsavedChanges) {
      setIsDiscardAlertOpen(true);
      return;
    }
    setIsOpen(nextOpen);
  }

  function handleCloseDialog() {
    handleDialogOpenChange(false);
  }

  function confirmDiscardChanges() {
    setHasUnsavedChanges(false);
    setIsDiscardAlertOpen(false);
    setIsOpen(false);
  }

  return (
    <>
      <Dialog open={isOpen} onOpenChange={handleDialogOpenChange}>
        <DialogTrigger asChild>
          <button
            type="button"
            className={`w-full rounded-lg border px-2.5 py-2 text-left text-xs shadow-sm transition-colors hover:brightness-95 ${statusItemClass[appointment.status]}`}
            aria-label={`Abrir detalhes do agendamento de ${appointment.customer.name}`}
          >
            <p className="font-semibold leading-tight">{formatTimeFromIso(appointment.start_time)}</p>
            <p className="mt-1 line-clamp-1 leading-tight">{appointment.customer.name}</p>
            <p className="mt-0.5 inline-flex items-center gap-1 leading-tight">
              <Scissors className="size-3" />
              <span className="line-clamp-1">{appointment.service.name}</span>
            </p>
          </button>
        </DialogTrigger>

        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Detalhes do agendamento</DialogTitle>
            <DialogDescription>
              {appointment.customer.name} • {formatDateFromIso(appointment.start_time)} as{" "}
              {formatTimeFromIso(appointment.start_time)}
            </DialogDescription>
          </DialogHeader>

          <AppointmentDetailsContent
            appointment={appointment}
            canEdit={canEdit}
            onDirtyChange={setHasUnsavedChanges}
            onClose={handleCloseDialog}
            onSaved={() => {
              setHasUnsavedChanges(false);
              setIsOpen(false);
            }}
          />
        </DialogContent>
      </Dialog>

      <DiscardChangesAlert
        open={isDiscardAlertOpen}
        onOpenChange={setIsDiscardAlertOpen}
        onConfirm={confirmDiscardChanges}
      />
    </>
  );
}

export function AppointmentsCalendarView({
  appointments,
  view,
  range,
  canEdit,
  isLoading,
  isError,
  onRetry,
}: AppointmentsCalendarViewProps) {
  const appointmentsByDay = useMemo(() => {
    const map = new Map<string, CalendarAppointmentItem[]>();

    for (const appointment of appointments) {
      const key = getDateKeyFromIso(appointment.start_time);
      const current = map.get(key) ?? [];
      current.push(appointment);
      map.set(key, current);
    }

    for (const [key, dayAppointments] of map.entries()) {
      dayAppointments.sort((a, b) =>
        new Date(a.start_time).getTime() - new Date(b.start_time).getTime()
      );
      map.set(key, dayAppointments);
    }

    return map;
  }, [appointments]);

  const rangeDays = useMemo(() => getRangeDateStrings(range), [range]);

  if (isLoading) {
    return (
      <div className="space-y-3 px-6 py-5">
        <Skeleton className="h-8 w-52 rounded-lg" />
        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2, 3, 4, 5].map((item) => (
            <Skeleton key={item} className="h-28 rounded-xl" />
          ))}
        </div>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="px-6 py-8 text-center">
        <p className="text-sm text-destructive">Erro ao carregar agendamentos do calendario.</p>
        <button
          type="button"
          onClick={onRetry}
          className="mt-2 text-xs text-primary underline"
        >
          Tentar novamente
        </button>
      </div>
    );
  }

  if (appointments.length === 0) {
    return (
      <div className="mx-6 my-6 flex flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed border-border/50 bg-muted/20 py-10 text-muted-foreground">
        <span className="flex size-10 items-center justify-center rounded-full bg-muted">
          <Calendar className="size-5" />
        </span>
        <p className="text-sm">Nenhum agendamento encontrado para o periodo selecionado</p>
      </div>
    );
  }

  if (view === "day") {
    const dayKey = range.range_start;
    const dayAppointments = appointmentsByDay.get(dayKey) ?? [];

    return (
      <div className="space-y-4 px-6 py-5">
        <div>
          <p className="text-xs uppercase text-muted-foreground">{formatWeekdayShort(dayKey)}</p>
          <h3 className="text-lg font-semibold">{formatDateShort(dayKey)}</h3>
        </div>

        <ul className="space-y-2">
          {dayAppointments.map((appointment) => (
            <li key={appointment.id}>
              <div className="rounded-xl border border-border/70 bg-background p-3">
                <div className="mb-2 flex items-center gap-2 text-sm text-muted-foreground">
                  <Clock className="size-4" />
                  {formatTimeFromIso(appointment.start_time)}
                </div>
                <CalendarAppointmentTrigger
                  appointment={appointment}
                  canEdit={canEdit}
                />
              </div>
            </li>
          ))}
        </ul>
      </div>
    );
  }

  if (view === "week") {
    return (
      <div className="grid gap-3 px-6 py-5 md:grid-cols-7">
        {rangeDays.map((dayKey) => {
          const dayAppointments = appointmentsByDay.get(dayKey) ?? [];
          return (
            <div key={dayKey} className="rounded-xl border border-border/70 bg-background p-2.5">
              <p className="text-[11px] uppercase text-muted-foreground">
                {formatWeekdayShort(dayKey)}
              </p>
              <p className="mb-2 text-sm font-semibold">{formatDateShort(dayKey)}</p>
              <div className="space-y-2">
                {dayAppointments.length === 0 ? (
                  <p className="text-[11px] text-muted-foreground">Sem agendamentos</p>
                ) : (
                  dayAppointments.map((appointment) => (
                    <CalendarAppointmentTrigger
                      key={appointment.id}
                      appointment={appointment}
                      canEdit={canEdit}
                    />
                  ))
                )}
              </div>
            </div>
          );
        })}
      </div>
    );
  }

  const firstDay = rangeDays[0] ?? range.range_start;
  const leadingEmptyCells = getWeekdayIndexMonday(firstDay);

  return (
    <div className="space-y-2 px-6 py-5">
      <div className="grid grid-cols-7 gap-2 text-center text-xs font-semibold text-muted-foreground">
        {weekDayHeaders.map((dayLabel) => (
          <div key={dayLabel}>{dayLabel}</div>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-2">
        {Array.from({ length: leadingEmptyCells }).map((_, index) => (
          <div
            key={`empty-${index}`}
            className="min-h-24 rounded-xl border border-transparent"
          />
        ))}

        {rangeDays.map((dayKey) => {
          const dayAppointments = appointmentsByDay.get(dayKey) ?? [];
          return (
            <div
              key={dayKey}
              className="min-h-24 rounded-xl border border-border/70 bg-background p-2"
            >
              <p className="mb-2 text-right text-xs font-semibold text-muted-foreground">
                {formatDateShort(dayKey)}
              </p>

              <div className="space-y-1.5">
                {dayAppointments.length === 0 ? (
                  <p className="text-[11px] text-muted-foreground">Sem agendamentos</p>
                ) : (
                  dayAppointments.map((appointment) => (
                    <CalendarAppointmentTrigger
                      key={appointment.id}
                      appointment={appointment}
                      canEdit={canEdit}
                    />
                  ))
                )}
              </div>
            </div>
          );
        })}
      </div>

      <p className="px-1 pt-1 text-xs text-muted-foreground">
        Clique em um agendamento para abrir detalhes e editar. Clicar em dia/horario vazio nao cria agendamento.
      </p>
    </div>
  );
}
