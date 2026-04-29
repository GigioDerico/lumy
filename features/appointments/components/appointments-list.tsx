"use client";

import { Calendar, Clock, Scissors, UserCircle } from "lucide-react";
import { useState } from "react";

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

import { useTodayAppointments } from "../hooks/use-today-appointments";
import { AppointmentDetailsContent } from "./appointment-details-content";
import type { Appointment, AppointmentStatus, TodayAppointmentsFilters } from "../types";

const statusBadgeClass: Record<AppointmentStatus, string> = {
  Confirmado: "bg-primary/10 text-primary rounded-full px-2 py-0.5 text-xs font-semibold",
  Pendente: "bg-amber-500/10 text-amber-600 rounded-full px-2 py-0.5 text-xs font-semibold",
  Finalizado: "bg-emerald-500/10 text-emerald-700 rounded-full px-2 py-0.5 text-xs font-semibold",
  Cancelado: "bg-destructive/10 text-destructive rounded-full px-2 py-0.5 text-xs font-semibold",
};

type DashboardRole = "admin" | "professional" | "receptionist" | null;

function formatTime(isoString: string): string {
  return new Date(isoString).toLocaleTimeString("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "America/Sao_Paulo",
  });
}

function AppointmentRow({
  appointment,
  canEdit,
}: {
  appointment: Appointment;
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
    <li>
      <Dialog open={isOpen} onOpenChange={handleDialogOpenChange}>
        <DialogTrigger asChild>
          <button
            type="button"
            className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-muted/50 focus:outline-none focus:ring-2 focus:ring-primary/25 md:gap-4 md:px-6 md:py-4"
            aria-label={`Abrir detalhes do agendamento de ${appointment.customer.name}`}
          >
            <p className="inline-flex shrink-0 items-center gap-1.5 text-sm font-semibold text-primary">
              <Clock className="size-4" />
              {formatTime(appointment.start_time)}
            </p>

            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold">{appointment.customer.name}</p>
              {appointment.customer.phone && (
                <p className="truncate text-xs text-muted-foreground">{appointment.customer.phone}</p>
              )}
            </div>

            <p className="hidden shrink-0 items-center gap-1.5 text-sm text-muted-foreground sm:inline-flex">
              <Scissors className="size-4 text-muted-foreground" />
              {appointment.service.name}
            </p>

            <p className="hidden shrink-0 items-center gap-1.5 text-sm text-muted-foreground md:inline-flex">
              <UserCircle className="size-4 text-muted-foreground" />
              {appointment.employee.name}
            </p>

            <span className={`shrink-0 ${statusBadgeClass[appointment.status]}`}>
              {appointment.status}
            </span>
          </button>
        </DialogTrigger>

        <DialogContent className="max-w-full sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Detalhes do agendamento</DialogTitle>
            <DialogDescription>
              {appointment.customer.name} às {formatTime(appointment.start_time)}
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
    </li>
  );
}

type AppointmentsListProps = {
  filters?: TodayAppointmentsFilters;
  viewerRole: DashboardRole;
};

export function AppointmentsList({ filters, viewerRole }: AppointmentsListProps) {
  const { data, isLoading, isError, refetch } = useTodayAppointments(filters);
  const canEditAppointments =
    viewerRole === "admin" || viewerRole === "receptionist" || viewerRole === "professional";

  return (
    <div className="rounded-2xl border border-border/60 bg-card shadow-sm">
      <div className="flex items-center justify-between border-b border-border/60 px-4 py-4 md:px-6 md:py-5">
        <h2 className="text-lg font-semibold">Próximos horários</h2>
        <button
          type="button"
          className="rounded-full border border-primary/30 px-4 py-2 text-xs font-semibold text-primary transition-colors hover:bg-primary/5"
        >
          Ver semana
        </button>
      </div>

      {isLoading ? (
        <ul className="divide-y divide-border/60 px-4 md:px-6">
          {[0, 1, 2].map((item) => (
            <li key={item} className="py-4">
              <Skeleton className="h-16 rounded-xl" />
            </li>
          ))}
        </ul>
      ) : isError ? (
        <div className="px-4 py-8 text-center md:px-6">
          <p className="text-sm text-destructive">Erro ao carregar agendamentos.</p>
          <button
            type="button"
            onClick={() => void refetch()}
            className="mt-2 text-xs text-primary underline"
          >
            Tentar novamente
          </button>
        </div>
      ) : !data || data.appointments.length === 0 ? (
        <div className="mx-4 my-6 flex flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed border-border/50 bg-muted/20 py-10 text-muted-foreground md:mx-6">
          <span className="flex size-10 items-center justify-center rounded-full bg-muted">
            <Calendar className="size-5" />
          </span>
          <p className="text-sm">Nenhum agendamento para hoje</p>
        </div>
      ) : (
        <ul className="divide-y divide-border/60">
          {data.appointments.map((appointment) => (
            <AppointmentRow key={appointment.id} appointment={appointment} canEdit={canEditAppointments} />
          ))}
        </ul>
      )}
    </div>
  );
}
