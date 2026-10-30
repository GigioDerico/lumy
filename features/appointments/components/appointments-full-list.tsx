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
import { usePendingRequests } from "../hooks/use-pending-requests";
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
import { PendingRequestsPanel } from "./pending-requests-panel";
import { AppointmentsCalendarView } from "./appointments-calendar-view";
import { NewAppointmentDialog } from "./new-appointment-dialog";

const LIMIT = 20;
const VIEW_MODE_STORAGE_KEY = "appointments:view-mode";
const CALENDAR_VIEW_STORAGE_KEY = "appointments:calendar-view";
const STATUS_OPTIONS: AppointmentStatus[] = [
  "Confirmado",
  "Pendente",
  "Finalizado",
  "Cancelado",
];

type DashboardRole = "admin" | "professional" | "receptionist" | null;

const statusBadgeClass: Record<AppointmentStatus, string> = {
  Confirmado: "bg-emerald-100 text-emerald-700 rounded-full px-2 py-0.5 text-xs font-semibold",
  Pendente: "bg-amber-500/10 text-amber-600 rounded-full px-2 py-0.5 text-xs font-semibold",
  Finalizado: "bg-emerald-500/10 text-emerald-700 rounded-full px-2 py-0.5 text-xs font-semibold",
  Cancelado: "bg-red-100 text-red-700 rounded-full px-2 py-0.5 text-xs font-semibold",
};

const STATUS_LABELS: Record<AppointmentStatus, string> = {
  Confirmado: "Confirmado",
  Pendente: "Pendente",
  Finalizado: "Finalizado",
  Cancelado: "Recusado",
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
            className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-muted/50 focus:outline-none focus:ring-2 focus:ring-primary/25 md:gap-4 md:px-6 md:py-4"
            aria-label={`Abrir detalhes do agendamento de ${appointment.customer.name}`}
          >
            <div className="flex shrink-0 flex-col">
              <p className="inline-flex items-center gap-1 text-sm font-semibold text-primary">
                <Clock className="size-3.5" />
                {formatTime(appointment.start_time)}
              </p>
              <p className="text-xs text-muted-foreground">{formatDate(appointment.start_time)}</p>
            </div>

            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold">{appointment.customer.name}</p>
              {appointment.customer.phone && (
                <p className="truncate text-xs text-muted-foreground">{appointment.customer.phone}</p>
              )}
            </div>

            <p className="hidden shrink-0 items-center gap-1.5 text-sm text-muted-foreground sm:inline-flex">
              <Scissors className="size-4 shrink-0" />
              <span className="truncate max-w-[120px]">{appointment.service.name}</span>
            </p>

            <p className="hidden shrink-0 items-center gap-1.5 text-sm text-muted-foreground md:inline-flex">
              <UserCircle className="size-4 shrink-0" />
              {appointment.employee.name}
            </p>

            <span className={`ml-auto shrink-0 ${statusBadgeClass[appointment.status]}`}>
             {STATUS_LABELS[appointment.status]}
            </span>
          </button>
        </DialogTrigger>

        <DialogContent className="max-w-full sm:max-w-2xl">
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
  const [statuses, setStatuses] = useState<AppointmentStatus[]>([]);

  const canSeePending = viewerRole === "admin" || viewerRole === "receptionist";
  const pendingRequests = usePendingRequests(canSeePending);
  const pendingCount = pendingRequests.data?.total ?? 0;
  const [pendingDialogOpen, setPendingDialogOpen] = useState(false);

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
      range_start: calendarRange.range_start,
      range_end: calendarRange.range_end,
      statuses: statuses.length ? statuses : undefined,
    },
    {
      enabled: viewMode === "list",
    }
  );

  const calendarQuery = useAppointmentsCalendar(
    {
      range_start: calendarRange.range_start,
      range_end: calendarRange.range_end,
      statuses: statuses.length ? statuses : undefined,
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
    setCalendarView("day");
    setPage(1);
  }

  function toggleStatus(value: AppointmentStatus) {
    setStatuses((current) =>
      current.includes(value)
        ? current.filter((status) => status !== value)
        : [...current, value]
    );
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
      {canSeePending && pendingCount > 0 && !statuses.includes("Pendente") && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-t-2xl border-b border-amber-200 bg-amber-50 px-4 py-3 md:px-6">
          <p className="text-sm font-medium text-amber-900">
            <span className="font-semibold">{pendingCount}</span>{" "}
            {pendingCount === 1
              ? "solicitação de agendamento pendente de confirmação"
              : "solicitações de agendamento pendentes de confirmação"}
          </p>
          <button
            type="button"
            onClick={() => setPendingDialogOpen(true)}
            className="inline-flex min-h-9 items-center justify-center rounded-full bg-amber-500 px-4 text-xs font-semibold text-white transition-colors hover:bg-amber-600"
          >
            Ver pendentes
          </button>
        </div>
      )}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border/60 px-4 py-4 md:px-6 md:py-5">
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

          <details className="relative">
            <summary className="flex min-h-11 cursor-pointer list-none items-center rounded-lg border border-border bg-background px-3 py-2 text-sm font-medium">
              {statuses.length === 0
                ? "Todos os status"
                : `${statuses.length} status selecionado${statuses.length > 1 ? "s" : ""}`}
            </summary>
            <div className="absolute right-0 z-20 mt-1 w-[240px] max-w-[calc(100vw-2rem)] rounded-xl border border-border bg-card p-2 shadow-lg">
              <button
                type="button"
                onClick={() => setStatuses([])}
                className="min-h-11 w-full rounded-lg px-3 text-left text-sm font-semibold hover:bg-muted"
              >
                Todos os status
              </button>
              {STATUS_OPTIONS.map((option) => (
                <label
                  key={option}
                  className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg px-3 text-sm hover:bg-muted"
                >
                  <input
                    type="checkbox"
                    checked={statuses.includes(option)}
                    onChange={() => toggleStatus(option)}
                    className="size-4 accent-primary"
                  />
                  {option === "Cancelado" ? "Recusado" : option}
                </label>
              ))}
            </div>
          </details>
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
        <ul className="divide-y divide-border/60 px-4 md:px-6">
          {[0, 1, 2].map((item) => (
            <li key={item} className="py-4">
              <Skeleton className="h-16 rounded-xl" />
            </li>
          ))}
        </ul>
      ) : appointmentsQuery.isError ? (
        <div className="px-4 py-8 text-center md:px-6">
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
        <div className="mx-4 my-6 flex flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed border-border/50 bg-muted/20 py-10 text-muted-foreground md:mx-6">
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
            <div className="flex items-center justify-between border-t border-border/60 px-4 py-4 md:px-6">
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

      <Dialog open={pendingDialogOpen} onOpenChange={setPendingDialogOpen}>
        <DialogContent className="max-w-full sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Solicitações a confirmar</DialogTitle>
            <DialogDescription>
              Confirme ou recuse as solicitações de agendamento dos clientes.
            </DialogDescription>
          </DialogHeader>
          <div className="-mx-6 max-h-[60vh] overflow-y-auto border-t border-border">
            <PendingRequestsPanel enabled={pendingDialogOpen} />
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
