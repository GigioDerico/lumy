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

import { useDebounce } from "../hooks/use-debounce";
import { useCustomers } from "../hooks/use-customers";
import { NewCustomerDialog } from "./new-customer-dialog";
import { CustomerDetailsContent } from "./customer-details-content";
import { formatBirthday } from "../birthday";
import type { Customer } from "../types";

const LIMIT = 20;

type DashboardRole = "admin" | "professional" | "receptionist" | null;

function getInitials(name: string): string {
  return name
    .split(" ")
    .slice(0, 2)
    .map((namePart) => namePart[0])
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

function CustomerRow({
  customer,
  canEdit,
  canViewFinancials,
}: {
  customer: Customer;
  canEdit: boolean;
  canViewFinancials: boolean;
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

  const birthday = formatBirthday(customer);

  return (
    <li>
      <Dialog open={isOpen} onOpenChange={handleDialogOpenChange}>
        <DialogTrigger asChild>
          <button
            type="button"
            className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-muted/50 focus:outline-none focus:ring-2 focus:ring-primary/25 md:gap-4 md:px-6 md:py-4"
          >
            <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-muted text-sm font-semibold text-muted-foreground">
              {getInitials(customer.name)}
            </span>

            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold">{customer.name}</p>
              <p className="truncate text-xs text-muted-foreground">
                {[customer.email, customer.phone].filter(Boolean).join(" · ") || "Sem contato"}
              </p>
              {birthday && (
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Aniversário: {birthday}
                </p>
              )}
            </div>

            {canViewFinancials ? (
              <p className="hidden shrink-0 items-center gap-1.5 text-sm font-semibold tabular-nums sm:inline-flex">
                <CircleDollarSign className="size-4 text-muted-foreground" />
                {formatCurrency(customer.total_spent)}
              </p>
            ) : null}

            <span className="shrink-0 rounded-full bg-primary/10 px-2 py-0.5 text-xs font-semibold text-primary">
              {customer.total_appointments}{" "}
              {customer.total_appointments === 1 ? "atend." : "atend."}
            </span>

            {customer.last_appointment && (
              <p className="hidden shrink-0 text-xs text-muted-foreground md:block">
                Último: {formatDate(customer.last_appointment)}
              </p>
            )}
          </button>
        </DialogTrigger>

        <DialogContent className="max-w-full sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Detalhes do cliente</DialogTitle>
            <DialogDescription>
              Consulte os dados e, se permitido, edite no mesmo popup.
            </DialogDescription>
          </DialogHeader>

            <CustomerDetailsContent
            key={[
              customer.id,
              customer.name,
              customer.email,
              customer.phone,
              customer.birthday,
              customer.preferences?.notes,
            ].join(":")}
              customer={customer}
              canEdit={canEdit}
              canViewFinancials={canViewFinancials}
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

type CustomersListProps = {
  viewerRole: DashboardRole;
};

export function CustomersList({ viewerRole }: CustomersListProps) {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  const debouncedSearch = useDebounce(search, 300);
  const { data, isLoading, isError, refetch } = useCustomers({
    page,
    limit: LIMIT,
    search: debouncedSearch,
  });

  const canEditCustomers = viewerRole === "admin" || viewerRole === "receptionist";
  const canViewFinancials = viewerRole === "admin" || viewerRole === "receptionist";

  function handleSearchChange(value: string) {
    setSearch(value);
    setPage(1);
  }

  return (
    <div className="rounded-2xl border border-border/60 bg-card shadow-sm">
      <div className="flex flex-col gap-3 border-b border-border/60 px-4 py-4 sm:flex-row sm:items-center sm:justify-between md:px-6 md:py-5">
        <div className="flex items-center gap-3">
          <h2 className="text-lg font-semibold">Clientes</h2>
          {data && (
            <span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
              {data.total} {data.total === 1 ? "cliente" : "clientes"}
            </span>
          )}
        </div>
        <div className="flex items-center gap-3">
          {canEditCustomers ? <NewCustomerDialog /> : null}
          <div className="relative flex-1 sm:flex-none sm:w-64">
            <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Buscar por nome, e-mail ou telefone..."
              className="w-full pl-9"
              value={search}
              onChange={(event) => handleSearchChange(event.target.value)}
            />
          </div>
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
          <p className="text-sm text-destructive">Erro ao carregar clientes.</p>
          <button
            type="button"
            onClick={() => void refetch()}
            className="mt-2 text-xs text-primary underline"
          >
            Tentar novamente
          </button>
        </div>
      ) : !data || data.customers.length === 0 ? (
        <div className="mx-4 my-6 flex flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed border-border/50 bg-muted/20 py-10 text-muted-foreground md:mx-6">
          <span className="flex size-10 items-center justify-center rounded-full bg-muted">
            <Users className="size-5" />
          </span>
          <p className="text-sm">
            {search ? "Nenhum cliente encontrado" : "Nenhum cliente cadastrado"}
          </p>
        </div>
      ) : (
        <>
          <ul className="divide-y divide-border/60">
            {data.customers.map((customer) => (
              <CustomerRow
                key={customer.id}
                customer={customer}
                canEdit={canEditCustomers}
                canViewFinancials={canViewFinancials}
              />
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
