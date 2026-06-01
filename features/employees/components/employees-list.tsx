"use client";

import { ChevronLeft, ChevronRight, CircleDollarSign, Search, Users } from "lucide-react";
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
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { useDebounce } from "@/features/customers";

import { EmployeeDetailsContent } from "./employee-details-content";
import { NewEmployeeDialog } from "./new-employee-dialog";
import { useEmployees } from "../hooks/use-employees";
import type { Employee } from "../types";

const LIMIT = 20;

const roleLabels = {
  admin: "Administrador",
  professional: "Profissional",
  receptionist: "Recepcionista",
} as const;

function getInitials(name: string): string {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
}

function formatCurrency(value: number): string {
  return value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function formatDate(isoString: string): string {
  return new Date(isoString).toLocaleDateString("pt-BR", {
    timeZone: "America/Sao_Paulo",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

function EmployeeRow({ employee, canEdit }: { employee: Employee; canEdit: boolean }) {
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
          >
            <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-muted text-sm font-semibold text-muted-foreground">
              {getInitials(employee.name)}
            </span>

            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <p className="truncate text-sm font-semibold">{employee.name}</p>
                {employee.role ? (
                  <span className="hidden shrink-0 rounded-full bg-primary/10 px-2 py-0.5 text-xs font-semibold text-primary sm:inline-flex">
                    {roleLabels[employee.role]}
                  </span>
                ) : null}
                {employee.is_active === false ? (
                  <span className="shrink-0 rounded-full bg-destructive/10 px-2 py-0.5 text-xs text-destructive">
                    Inativo
                  </span>
                ) : null}
                {employee.invite_pending ? (
                  <span className="hidden shrink-0 rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground sm:inline-flex">
                    Convite pendente
                  </span>
                ) : null}
              </div>
              <p className="truncate text-xs text-muted-foreground">
                {[employee.email, employee.phone].filter(Boolean).join(" · ") || "Sem contato"}
              </p>
            </div>

            <span className="hidden shrink-0 items-center gap-1.5 text-sm font-semibold tabular-nums sm:inline-flex">
              <Users className="size-4 text-muted-foreground" />
              {employee.total_services} {employee.total_services === 1 ? "serv." : "serv."}
            </span>

            <p className="shrink-0 items-center gap-1.5 text-sm font-semibold tabular-nums inline-flex">
              <CircleDollarSign className="size-4 text-muted-foreground" />
              {formatCurrency(employee.total_commissions)}
            </p>

            <p className="hidden shrink-0 text-xs text-muted-foreground md:block">
              Desde {formatDate(employee.created_at)}
            </p>
          </button>
        </DialogTrigger>

        <DialogContent className="max-w-full sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Detalhes do colaborador</DialogTitle>
            <DialogDescription>
              Consulte os dados e, se permitido, edite no mesmo popup.
            </DialogDescription>
          </DialogHeader>

          <EmployeeDetailsContent
            employee={employee}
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

export function EmployeesList() {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  const debouncedSearch = useDebounce(search, 400);

  const { data, isLoading, isError, refetch } = useEmployees({
    page,
    limit: LIMIT,
    search: debouncedSearch,
  });

  function handleSearchChange(value: string) {
    setSearch(value);
    setPage(1);
  }

  return (
    <div className="rounded-2xl border border-border/60 bg-card shadow-sm">
      <div className="flex flex-col gap-3 border-b border-border/60 px-4 py-4 sm:flex-row sm:items-center sm:justify-between md:px-6 md:py-5">
        <div className="flex items-center gap-3">
          <h2 className="text-lg font-semibold">Colaboradores</h2>
          {data && (
            <span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
              {data.total} {data.total === 1 ? "colaborador" : "colaboradores"}
            </span>
          )}
        </div>

        <div className="flex items-center gap-3">
          <div className="relative flex-1 sm:flex-none sm:w-64">
            <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Buscar por nome, e-mail ou telefone..."
              className="w-full pl-9"
              value={search}
              onChange={(event) => handleSearchChange(event.target.value)}
            />
          </div>
          <NewEmployeeDialog />
        </div>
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
          <p className="text-sm text-destructive">Erro ao carregar colaboradores.</p>
          <button
            type="button"
            onClick={() => void refetch()}
            className="mt-2 text-xs text-primary underline"
          >
            Tentar novamente
          </button>
        </div>
      ) : !data || data.employees.length === 0 ? (
        <div className="mx-4 my-6 flex flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed border-border/50 bg-muted/20 py-10 text-muted-foreground md:mx-6">
          <span className="flex size-10 items-center justify-center rounded-full bg-muted">
            <Users className="size-5" />
          </span>
          <p className="text-sm">
            {search ? "Nenhum colaborador encontrado" : "Nenhum colaborador cadastrado"}
          </p>
        </div>
      ) : (
        <>
          <ul className="divide-y divide-border/60">
            {data.employees.map((employee) => (
              <EmployeeRow key={employee.uuid ?? employee.id} employee={employee} canEdit={false} />
            ))}
          </ul>

          {data.pages > 1 && (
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
                Página {page} de {data.pages}
              </span>

              <button
                type="button"
                disabled={page >= data.pages}
                onClick={() => setPage((value) => value + 1)}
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
