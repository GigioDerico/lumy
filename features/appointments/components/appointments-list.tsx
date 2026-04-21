"use client";

import { Calendar, Clock, Scissors, UserCircle } from "lucide-react";

import { Skeleton } from "@/components/ui/skeleton";

import { useTodayAppointments } from "../hooks/use-today-appointments";
import type { Appointment, AppointmentStatus, TodayAppointmentsFilters } from "../types";

const statusBadgeClass: Record<AppointmentStatus, string> = {
  Confirmado: "bg-primary/10 text-primary rounded-full px-2 py-0.5 text-xs font-semibold",
  Pendente: "bg-amber-500/10 text-amber-600 rounded-full px-2 py-0.5 text-xs font-semibold",
  Finalizado: "bg-emerald-500/10 text-emerald-700 rounded-full px-2 py-0.5 text-xs font-semibold",
  Cancelado: "bg-destructive/10 text-destructive rounded-full px-2 py-0.5 text-xs font-semibold",
};

function formatTime(isoString: string): string {
  return new Date(isoString).toLocaleTimeString("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "America/Sao_Paulo",
  });
}

function AppointmentRow({ appointment }: { appointment: Appointment }) {
  return (
    <li className="flex flex-wrap items-center gap-4 px-6 py-4 hover:bg-muted/50">
      <p className="inline-flex min-w-[72px] items-center gap-2 text-sm font-semibold text-primary">
        <Clock className="size-4" />
        {formatTime(appointment.start_time)}
      </p>
      <div className="min-w-[160px]">
        <p className="text-sm font-semibold">{appointment.customer.name}</p>
        {appointment.customer.phone && (
          <p className="text-xs text-muted-foreground">{appointment.customer.phone}</p>
        )}
      </div>
      <p className="inline-flex items-center gap-2 text-sm text-muted-foreground">
        <Scissors className="size-4 text-muted-foreground" />
        {appointment.service.name}
      </p>
      <p className="inline-flex items-center gap-2 text-sm text-muted-foreground">
        <UserCircle className="size-4 text-muted-foreground" />
        {appointment.employee.name}
      </p>
      <span className={statusBadgeClass[appointment.status]}>{appointment.status}</span>
    </li>
  );
}

interface AppointmentsListProps {
  filters?: TodayAppointmentsFilters;
}

export function AppointmentsList({ filters }: AppointmentsListProps) {
  const { data, isLoading, isError, refetch } = useTodayAppointments(filters);

  return (
    <div className="rounded-2xl border border-border/60 bg-card shadow-sm">
      <div className="flex items-center justify-between border-b border-border/60 px-6 py-5">
        <h2 className="text-lg font-semibold">Próximos horários</h2>
        <button
          type="button"
          className="rounded-full border border-primary/30 px-4 py-2 text-xs font-semibold text-primary transition-colors hover:bg-primary/5"
        >
          Ver semana
        </button>
      </div>

      {isLoading ? (
        <ul className="divide-y divide-border/60 px-6">
          {[0, 1, 2].map((i) => (
            <li key={i} className="py-4">
              <Skeleton className="h-16 rounded-xl" />
            </li>
          ))}
        </ul>
      ) : isError ? (
        <div className="px-6 py-8 text-center">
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
        <div className="mx-6 my-6 flex flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed border-border/50 bg-muted/20 py-10 text-muted-foreground">
          <span className="flex size-10 items-center justify-center rounded-full bg-muted">
            <Calendar className="size-5" />
          </span>
          <p className="text-sm">Nenhum agendamento para hoje</p>
        </div>
      ) : (
        <ul className="divide-y divide-border/60">
          {data.appointments.map((appointment) => (
            <AppointmentRow key={appointment.id} appointment={appointment} />
          ))}
        </ul>
      )}
    </div>
  );
}
