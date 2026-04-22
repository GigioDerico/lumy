"use client";

import { ChevronLeft, ChevronRight, CircleDollarSign, Search, Users } from "lucide-react";
import { useState } from "react";

import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { useDebounce } from "@/features/customers";

import { EditEmployeeDialog } from "./edit-employee-dialog";
import { NewEmployeeDialog } from "./new-employee-dialog";
import { useEmployees } from "../hooks/use-employees";
import type { Employee } from "../types";

const LIMIT = 20;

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

function EmployeeRow({ employee }: { employee: Employee }) {
  return (
    <li className="flex flex-wrap items-center gap-4 px-6 py-4 hover:bg-muted/50">
      <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-muted text-sm font-semibold text-muted-foreground">
        {getInitials(employee.name)}
      </span>

      <div className="min-w-[170px] flex-1">
        <p className="text-sm font-semibold">{employee.name}</p>
        <p className="text-xs text-muted-foreground">
          {[employee.email, employee.phone].filter(Boolean).join(" · ") || "Sem contato"}
        </p>
      </div>

      <span className="inline-flex items-center gap-1.5 text-sm font-semibold tabular-nums">
        <Users className="size-4 text-muted-foreground" />
        {employee.total_services} {employee.total_services === 1 ? "serviço" : "serviços"}
      </span>

      <p className="inline-flex items-center gap-1.5 text-sm font-semibold tabular-nums">
        <CircleDollarSign className="size-4 text-muted-foreground" />
        {formatCurrency(employee.total_commissions)}
      </p>

      <div className="ml-auto flex items-center gap-2">
        <p className="text-xs text-muted-foreground">Desde {formatDate(employee.created_at)}</p>
        <EditEmployeeDialog
          employee={{
            id: employee.id,
            name: employee.name,
            email: employee.email,
            phone: employee.phone,
          }}
        />
      </div>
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
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border/60 px-6 py-5">
        <div className="flex items-center gap-3">
          <h2 className="text-lg font-semibold">Funcionários</h2>
          {data && (
            <span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
              {data.total} {data.total === 1 ? "funcionário" : "funcionários"}
            </span>
          )}
        </div>

        <div className="flex w-full items-center gap-3 sm:w-auto">
          <NewEmployeeDialog />

          <div className="relative w-full max-w-xs">
            <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Buscar por nome, e-mail ou telefone..."
              className="pl-9"
              value={search}
              onChange={(event) => handleSearchChange(event.target.value)}
            />
          </div>
        </div>
      </div>

      {isLoading ? (
        <ul className="divide-y divide-border/60 px-6">
          {[0, 1, 2].map((item) => (
            <li key={item} className="py-4">
              <Skeleton className="h-16 rounded-xl" />
            </li>
          ))}
        </ul>
      ) : isError ? (
        <div className="px-6 py-8 text-center">
          <p className="text-sm text-destructive">Erro ao carregar funcionários.</p>
          <button
            type="button"
            onClick={() => void refetch()}
            className="mt-2 text-xs text-primary underline"
          >
            Tentar novamente
          </button>
        </div>
      ) : !data || data.employees.length === 0 ? (
        <div className="mx-6 my-6 flex flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed border-border/50 bg-muted/20 py-10 text-muted-foreground">
          <span className="flex size-10 items-center justify-center rounded-full bg-muted">
            <Users className="size-5" />
          </span>
          <p className="text-sm">
            {search ? "Nenhum funcionário encontrado" : "Nenhum funcionário cadastrado"}
          </p>
        </div>
      ) : (
        <>
          <ul className="divide-y divide-border/60">
            {data.employees.map((employee) => (
              <EmployeeRow key={employee.id} employee={employee} />
            ))}
          </ul>

          {data.pages > 1 && (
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
