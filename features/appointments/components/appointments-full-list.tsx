"use client";

import {
  Calendar,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock,
  List,
  Scissors,
  UserCircle,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";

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

import { useAppointments } from "../hooks/use-appointments";
import { useAppointmentsCalendar } from "../hooks/use-appointments-calendar";
import {
  formatRangeLabel,
  getCalendarRange,
  getTodayDateString,
  shiftFocusDate,
} from "../lib/calendar-period";
import type {
  AppointmentListItem,
  AppointmentStatus,
  CalendarGranularity,
  CalendarViewMode,
} from "../types";
import { AppointmentDetailsContent } from "./appointment-details-content";
import { AppointmentsCalendarView } from "./appointments-calendar-view";
import { NewAppointmentDialog } from "./new-appointment-dialog";

const LIMIT = 20;
const VIEW_MODE_STORAGE_KEY = "appointments:view-mode";
const CALENDAR_VIEW_STORAGE_KEY = "appointments:calendar-view";

type DashboardRole = "admin" | "professional" | "receptionist" | null;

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

function formatDate(isoString: string): string {
  return new Date(isoString).toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: "America/Sao_Paulo",
  });
}

function parseStoredViewMode(value: string | null): CalendarViewMode | null {
  return value === "list" || value === "calendar" ? value : null;
}

function parseStoredCalendarView(value: string | null): CalendarGranularity | null {
  return value === "month" || value === "week" || value === "day" ? value : null;
}

function AppointmentRow({
  appointment,
  canEdit,
}: {
  appointment: AppointmentListItem;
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
            className="flex w-full flex-wrap items-start gap-4 px-6 py-4 text-left transition-colors hover:bg-muted/50 focus:outline-none focus:ring-2 focus:ring-primary/25"
            aria-label={`Abrir detalhes do agendamento de ${appointment.customer.name}`}
          >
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

            <div className="ml-auto flex min-w-[130px] flex-col items-end gap-2">
              <span className={statusBadgeClass[appointment.status]}>{appointment.status}</span>
            </div>

            {appointment.notes && (
              <p className="w-full text-xs text-muted-foreground italic">
                {appointment.notes.length > 80 ? `${appointment.notes.slice(0, 80)}...` : appointment.notes}
              </p>
            )}
          </button>
        </DialogTrigger>

        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Detalhes do agendamento</DialogTitle>
            <DialogDescription>
              {appointment.customer.name} • {formatDate(appointment.start_time)} as{" "}
              {formatTime(appointment.start_time)}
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

type AppointmentsFullListProps = {
  initialDate?: string;
  viewerRole: DashboardRole;
};

export function AppointmentsFullList({ initialDate, viewerRole }: AppointmentsFullListProps) {
  const [page, setPage] = useState(1);
  const [focusDate, setFocusDate] = useState(initialDate ?? getTodayDateString());
  const [status, setStatus] = useState<AppointmentStatus | "">("");

  const [viewMode, setViewMode] = useState<CalendarViewMode>("list");
  const [calendarView, setCalendarView] = useState<CalendarGranularity>("week");
  const [preferencesLoaded, setPreferencesLoaded] = useState(false);

  useEffect(() => {
    const storedViewMode = parseStoredViewMode(
      window.localStorage.getItem(VIEW_MODE_STORAGE_KEY)
    );
    const storedCalendarView = parseStoredCalendarView(
      window.localStorage.getItem(CALENDAR_VIEW_STORAGE_KEY)
    );

    if (storedViewMode) setViewMode(storedViewMode);
    if (storedCalendarView) setCalendarView(storedCalendarView);

    setPreferencesLoaded(true);
  }, []);

  useEffect(() => {
    if (!preferencesLoaded) return;
    window.localStorage.setItem(VIEW_MODE_STORAGE_KEY, viewMode);
  }, [preferencesLoaded, viewMode]);

  useEffect(() => {
    if (!preferencesLoaded) return;
    window.localStorage.setItem(CALENDAR_VIEW_STORAGE_KEY, calendarView);
  }, [calendarView, preferencesLoaded]);

  const calendarRange = useMemo(
    () => getCalendarRange(focusDate, calendarView),
    [calendarView, focusDate]
  );

  const appointmentsQuery = useAppointments(
    {
      page,
      date: focusDate || undefined,
      status: status || undefined,
    },
    {
      enabled: viewMode === "list",
    }
  );

  const calendarQuery = useAppointmentsCalendar(
    {
      range_start: calendarRange.range_start,
      range_end: calendarRange.range_end,
      status: status || undefined,
    },
    {
      enabled: viewMode === "calendar",
    }
  );

  const totalPages = appointmentsQuery.data
    ? Math.ceil(appointmentsQuery.data.total / LIMIT)
    : 1;

  const totalAppointments =
    viewMode === "calendar"
      ? (calendarQuery.data?.total ?? 0)
      : (appointmentsQuery.data?.total ?? 0);

  const canEditAppointments =
    viewerRole === "admin" || viewerRole === "receptionist" || viewerRole === "professional";

  function handleDateChange(value: string) {
    setFocusDate(value);
    setPage(1);
  }

  function handleStatusChange(value: string) {
    setStatus(value as AppointmentStatus | "");
    setPage(1);
  }

  function handleChangeViewMode(nextViewMode: CalendarViewMode) {
    setViewMode(nextViewMode);
    if (nextViewMode === "list") {
      setPage(1);
    }
  }

  function handleChangeCalendarView(nextView: CalendarGranularity) {
    setCalendarView(nextView);
  }

  function goToPreviousPeriod() {
    setFocusDate((currentFocusDate) =>
      shiftFocusDate(currentFocusDate, calendarView, -1)
    );
  }

  function goToNextPeriod() {
    setFocusDate((currentFocusDate) =>
      shiftFocusDate(currentFocusDate, calendarView, 1)
    );
  }

  function goToToday() {
    setFocusDate(getTodayDateString());
  }

  return (
    <div className="rounded-2xl border border-border/60 bg-card shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border/60 px-6 py-5">
        <div className="flex items-center gap-3">
          <h2 className="text-lg font-semibold">Agendamentos</h2>
          <span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
            {totalAppointments} {totalAppointments === 1 ? "agendamento" : "agendamentos"}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <NewAppointmentDialog initialDate={focusDate} />

          <div className="inline-flex overflow-hidden rounded-lg border border-border/80 bg-background">
            <button
              type="button"
              onClick={() => handleChangeViewMode("list")}
              className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold ${
                viewMode === "list"
                  ? "bg-primary/10 text-primary"
                  : "text-muted-foreground hover:bg-muted"
              }`}
            >
              <List className="size-3.5" />
              Lista
            </button>
            <button
              type="button"
              onClick={() => handleChangeViewMode("calendar")}
              className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold ${
                viewMode === "calendar"
                  ? "bg-primary/10 text-primary"
                  : "text-muted-foreground hover:bg-muted"
              }`}
            >
              <CalendarDays className="size-3.5" />
              Calendario
            </button>
          </div>

          {viewMode === "calendar" ? (
            <>
              <div className="inline-flex overflow-hidden rounded-lg border border-border/80 bg-background">
                <button
                  type="button"
                  onClick={() => handleChangeCalendarView("month")}
                  className={`px-3 py-2 text-xs font-semibold ${
                    calendarView === "month"
                      ? "bg-primary/10 text-primary"
                      : "text-muted-foreground hover:bg-muted"
                  }`}
                >
                  Mes
                </button>
                <button
                  type="button"
                  onClick={() => handleChangeCalendarView("week")}
                  className={`px-3 py-2 text-xs font-semibold ${
                    calendarView === "week"
                      ? "bg-primary/10 text-primary"
                      : "text-muted-foreground hover:bg-muted"
                  }`}
                >
                  Semana
                </button>
                <button
                  type="button"
                  onClick={() => handleChangeCalendarView("day")}
                  className={`px-3 py-2 text-xs font-semibold ${
                    calendarView === "day"
                      ? "bg-primary/10 text-primary"
                      : "text-muted-foreground hover:bg-muted"
                  }`}
                >
                  Dia
                </button>
              </div>

              <div className="inline-flex items-center gap-1 rounded-lg border border-border/80 bg-background px-1 py-1">
                <button
                  type="button"
                  onClick={goToPreviousPeriod}
                  className="inline-flex size-7 items-center justify-center rounded-md text-muted-foreground hover:bg-muted"
                  aria-label="Periodo anterior"
                >
                  <ChevronLeft className="size-4" />
                </button>
                <button
                  type="button"
                  onClick={goToToday}
                  className="rounded-md px-2 py-1 text-xs font-semibold text-muted-foreground hover:bg-muted"
                >
                  Hoje
                </button>
                <button
                  type="button"
                  onClick={goToNextPeriod}
                  className="inline-flex size-7 items-center justify-center rounded-md text-muted-foreground hover:bg-muted"
                  aria-label="Proximo periodo"
                >
                  <ChevronRight className="size-4" />
                </button>
              </div>

              <p className="text-xs text-muted-foreground capitalize">
                {formatRangeLabel(calendarRange, calendarView)}
              </p>
            </>
          ) : (
            <input
              type="date"
              value={focusDate}
              onChange={(event) => handleDateChange(event.target.value)}
              className="rounded-lg border border-border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40"
            />
          )}

          <select
            value={status}
            onChange={(event) => handleStatusChange(event.target.value)}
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

      {viewMode === "calendar" ? (
        <AppointmentsCalendarView
          appointments={calendarQuery.data?.appointments ?? []}
          view={calendarView}
          range={calendarRange}
          canEdit={canEditAppointments}
          isLoading={calendarQuery.isLoading}
          isError={calendarQuery.isError}
          onRetry={() => {
            void calendarQuery.refetch();
          }}
        />
      ) : appointmentsQuery.isLoading ? (
        <ul className="divide-y divide-border/60 px-6">
          {[0, 1, 2].map((item) => (
            <li key={item} className="py-4">
              <Skeleton className="h-16 rounded-xl" />
            </li>
          ))}
        </ul>
      ) : appointmentsQuery.isError ? (
        <div className="px-6 py-8 text-center">
          <p className="text-sm text-destructive">Erro ao carregar agendamentos.</p>
          <button
            type="button"
            onClick={() => {
              void appointmentsQuery.refetch();
            }}
            className="mt-2 text-xs text-primary underline"
          >
            Tentar novamente
          </button>
        </div>
      ) : !appointmentsQuery.data || appointmentsQuery.data.appointments.length === 0 ? (
        <div className="mx-6 my-6 flex flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed border-border/50 bg-muted/20 py-10 text-muted-foreground">
          <span className="flex size-10 items-center justify-center rounded-full bg-muted">
            <Calendar className="size-5" />
          </span>
          <p className="text-sm">Nenhum agendamento encontrado para os filtros selecionados</p>
        </div>
      ) : (
        <>
          <ul className="divide-y divide-border/60">
            {appointmentsQuery.data.appointments.map((appointment) => (
              <AppointmentRow
                key={appointment.id}
                appointment={appointment}
                canEdit={canEditAppointments}
              />
            ))}
          </ul>

          {totalPages > 1 && (
            <div className="flex items-center justify-between border-t border-border/60 px-6 py-4">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((value) => value - 1)}
                className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ChevronLeft className="size-4" />
                Anterior
              </button>

              <span className="text-xs text-muted-foreground">
                Pagina {page} de {totalPages}
              </span>

              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((value) => value + 1)}
                className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40"
              >
                Proximo
                <ChevronRight className="size-4" />
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
