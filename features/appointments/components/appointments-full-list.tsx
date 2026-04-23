"use client";

import { Calendar, ChevronLeft, ChevronRight, Clock, Scissors, UserCircle } from "lucide-react";
import { useState } from "react";

import { Skeleton } from "@/components/ui/skeleton";

import { useAppointments } from "../hooks/use-appointments";
import { NewAppointmentDialog } from "./new-appointment-dialog";
import type { AppointmentListItem, AppointmentStatus } from "../types";

const LIMIT = 20;

const statusBadgeClass: Record<AppointmentStatus, string> = {
  Confirmado: "bg-primary/10 text-primary rounded-full px-2 py-0.5 text-xs font-semibold",
  Pendente: "bg-amber-500/10 text-amber-600 rounded-full px-2 py-0.5 text-xs font-semibold",
  Finalizado: "bg-emerald-500/10 text-emerald-700 rounded-full px-2 py-0.5 text-xs font-semibold",
  Cancelado: "bg-destructive/10 text-destructive rounded-full px-2 py-0.5 text-xs font-semibold",
};

function getTodayDateString(): string {
  return new Date().toLocaleDateString("sv", { timeZone: "America/Sao_Paulo" });
}

function formatTime(isoString: string): string {
  return new Date(isoString).toLocaleTimeString("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "America/Sao_Paulo",
  });
}

function formatDate(isoString: string): string {
  return new Date(isoString).toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: "America/Sao_Paulo",
  });
}

function AppointmentRow({ appointment }: { appointment: AppointmentListItem }) {
  return (
    <li className="flex flex-wrap items-start gap-4 px-6 py-4 hover:bg-muted/50">
      <div className="flex min-w-[90px] flex-col">
        <p className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary">
          <Clock className="size-3.5" />
          {formatTime(appointment.start_time)}
        </p>
        <p className="text-xs text-muted-foreground">{formatDate(appointment.start_time)}</p>
      </div>

      <div className="min-w-[150px] flex-1">
        <p className="text-sm font-semibold">{appointment.customer.name}</p>
        {appointment.customer.phone && (
          <p className="text-xs text-muted-foreground">{appointment.customer.phone}</p>
        )}
      </div>

      <p className="inline-flex items-center gap-1.5 text-sm text-muted-foreground">
        <Scissors className="size-4 shrink-0" />
        <span>
          {appointment.service.name}
          <span className="ml-1 text-xs">({appointment.service.duration_minutes} min)</span>
        </span>
      </p>

      <p className="inline-flex items-center gap-1.5 text-sm text-muted-foreground">
        <UserCircle className="size-4 shrink-0" />
        {appointment.employee.name}
      </p>

      <span className={statusBadgeClass[appointment.status]}>{appointment.status}</span>

      {appointment.notes && (
        <p className="w-full text-xs text-muted-foreground italic">
          {appointment.notes.length > 80 ? `${appointment.notes.slice(0, 80)}…` : appointment.notes}
        </p>
      )}
    </li>
  );
}

interface AppointmentsFullListProps {
  initialDate?: string;
}

export function AppointmentsFullList({ initialDate }: AppointmentsFullListProps) {
  const [page, setPage] = useState(1);
  const [date, setDate] = useState(initialDate ?? getTodayDateString());
  const [status, setStatus] = useState<AppointmentStatus | "">("");

  const { data, isLoading, isError, refetch } = useAppointments({
    page,
    date: date || undefined,
    status: status || undefined,
  });

  const totalPages = data ? Math.ceil(data.total / LIMIT) : 1;

  function handleDateChange(value: string) {
    setDate(value);
    setPage(1);
  }

  function handleStatusChange(value: string) {
    setStatus(value as AppointmentStatus | "");
    setPage(1);
  }

  return (
    <div className="rounded-2xl border border-border/60 bg-card shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border/60 px-6 py-5">
        <div className="flex items-center gap-3">
          <h2 className="text-lg font-semibold">Agendamentos</h2>
          {data && (
            <span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
              {data.total} {data.total === 1 ? "agendamento" : "agendamentos"}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <NewAppointmentDialog initialDate={date} />

          <input
            type="date"
            value={date}
            onChange={(e) => handleDateChange(e.target.value)}
            className="rounded-lg border border-border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40"
          />

          <select
            value={status}
            onChange={(e) => handleStatusChange(e.target.value)}
            className="rounded-lg border border-border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40"
          >
            <option value="">Todos os status</option>
            <option value="Confirmado">Confirmado</option>
            <option value="Pendente">Pendente</option>
            <option value="Finalizado">Finalizado</option>
            <option value="Cancelado">Cancelado</option>
          </select>
        </div>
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
          <p className="text-sm">Nenhum agendamento encontrado para os filtros selecionados</p>
        </div>
      ) : (
        <>
          <ul className="divide-y divide-border/60">
            {data.appointments.map((appointment) => (
              <AppointmentRow key={appointment.id} appointment={appointment} />
            ))}
          </ul>

          {totalPages > 1 && (
            <div className="flex items-center justify-between border-t border-border/60 px-6 py-4">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
                className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ChevronLeft className="size-4" />
                Anterior
              </button>

              <span className="text-xs text-muted-foreground">
                Página {page} de {totalPages}
              </span>

              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40"
              >
                Próximo
                <ChevronRight className="size-4" />
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
