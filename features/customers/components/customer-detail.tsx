"use client";

import { ArrowLeft, Calendar, CircleDollarSign, Clock, Trash2, User } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Skeleton } from "@/components/ui/skeleton";

import { EditCustomerDialog } from "./edit-customer-dialog";
import { useDeleteCustomer } from "../hooks/use-delete-customer";
import { useCustomerDetail } from "../hooks/use-customer-detail";
import type { ServiceHistoryEntry } from "../types";

function formatCurrency(value: number): string {
  return value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function formatDateTime(isoString: string): string {
  return new Date(isoString).toLocaleString("pt-BR", {
    timeZone: "America/Sao_Paulo",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatDate(isoString: string): string {
  return new Date(isoString).toLocaleDateString("pt-BR", {
    timeZone: "America/Sao_Paulo",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

function getInitials(name: string): string {
  return name
    .split(" ")
    .slice(0, 2)
    .map((n) => n[0])
    .join("")
    .toUpperCase();
}

function HistoryRow({ entry }: { entry: ServiceHistoryEntry }) {
  return (
    <li className="flex flex-wrap items-center gap-4 px-6 py-4">
      <div className="min-w-[160px] flex-1">
        <p className="text-sm font-medium">
          {entry.service_name ?? <span className="italic text-muted-foreground">Serviço removido</span>}
        </p>
        <p className="text-xs text-muted-foreground">
          {entry.employee_name ?? "Funcionário removido"} · {formatDateTime(entry.date)}
        </p>
      </div>
      <p className="text-sm font-semibold tabular-nums">{formatCurrency(entry.price)}</p>
      <span className="rounded-full bg-green-100 px-2 py-0.5 text-xs font-semibold text-green-700">
        {entry.status}
      </span>
    </li>
  );
}

interface CustomerDetailProps {
  customerId: string;
  isAdmin: boolean;
}

export function CustomerDetail({ customerId, isAdmin }: CustomerDetailProps) {
  const router = useRouter();
  const { data, isLoading, isError } = useCustomerDetail(customerId);
  const { mutate: deleteCustomer, isPending: isDeleting } = useDeleteCustomer();

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-32 rounded-2xl" />
        <Skeleton className="h-24 rounded-2xl" />
        <Skeleton className="h-64 rounded-2xl" />
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div className="rounded-2xl border border-destructive/30 bg-destructive/5 px-6 py-8 text-center">
        <p className="text-sm text-destructive">
          Cliente não encontrado ou erro ao carregar dados.
        </p>
        <Link href="/clientes" className="mt-2 inline-block text-xs text-primary underline">
          Voltar para a lista
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center gap-3">
        <Link
          href="/clientes"
          className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-4" />
          Clientes
        </Link>
      </div>

      {/* Perfil */}
      <div className="rounded-2xl border border-border/60 bg-card shadow-sm">
        <div className="flex flex-wrap items-start gap-4 px-6 py-5">
          <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-muted text-base font-bold text-muted-foreground">
            {getInitials(data.name)}
          </span>
          <div className="flex-1">
            <h1 className="text-xl font-bold">{data.name}</h1>
            <p className="text-sm text-muted-foreground">
              {[data.email, data.phone].filter(Boolean).join(" · ") || "Sem contato"}
            </p>
            {data.preferences?.notes && (
              <p className="mt-1 text-xs text-muted-foreground italic">
                {data.preferences.notes}
              </p>
            )}
          </div>
          <div className="flex items-center gap-2">
            <EditCustomerDialog customer={{ ...data, created_at: data.created_at, total_appointments: data.total_appointments, total_spent: data.total_spent, last_appointment: data.last_appointment }} />
            {isAdmin && (
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <button
                    className="inline-flex items-center gap-1.5 rounded-xl border border-destructive/30 px-3 py-2 text-sm font-medium text-destructive transition-colors hover:bg-destructive/5 focus:outline-none focus:ring-2 focus:ring-destructive/30 disabled:pointer-events-none disabled:opacity-50"
                    disabled={isDeleting}
                  >
                    <Trash2 className="size-4" />
                    Excluir cliente
                  </button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Confirmar exclusão</AlertDialogTitle>
                    <AlertDialogDescription>
                      Esta ação não pode ser desfeita. O cliente será removido da listagem permanentemente.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Cancelar</AlertDialogCancel>
                    <AlertDialogAction
                      onClick={() =>
                        deleteCustomer(customerId, {
                          onSuccess: () => router.push("/clientes"),
                        })
                      }
                    >
                      Excluir
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            )}
          </div>
        </div>
        <p className="border-t border-border/60 px-6 py-3 text-xs text-muted-foreground">
          Cliente desde {formatDate(data.created_at)}
        </p>
      </div>

      {/* Métricas */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="flex items-center gap-3 rounded-2xl border border-border/60 bg-card px-5 py-4 shadow-sm">
          <Calendar className="size-5 text-muted-foreground" />
          <div>
            <p className="text-xs text-muted-foreground">Atendimentos</p>
            <p className="text-lg font-bold tabular-nums">{data.total_appointments}</p>
          </div>
        </div>
        <div className="flex items-center gap-3 rounded-2xl border border-border/60 bg-card px-5 py-4 shadow-sm">
          <CircleDollarSign className="size-5 text-muted-foreground" />
          <div>
            <p className="text-xs text-muted-foreground">Total gasto</p>
            <p className="text-lg font-bold tabular-nums">{formatCurrency(data.total_spent)}</p>
          </div>
        </div>
        <div className="flex items-center gap-3 rounded-2xl border border-border/60 bg-card px-5 py-4 shadow-sm">
          <Clock className="size-5 text-muted-foreground" />
          <div>
            <p className="text-xs text-muted-foreground">Último atendimento</p>
            <p className="text-sm font-semibold">
              {data.last_appointment ? formatDate(data.last_appointment) : "—"}
            </p>
          </div>
        </div>
      </div>

      {/* Histórico */}
      <div className="rounded-2xl border border-border/60 bg-card shadow-sm">
        <div className="flex items-center gap-3 border-b border-border/60 px-6 py-4">
          <User className="size-4 text-muted-foreground" />
          <h2 className="text-base font-semibold">Histórico de atendimentos</h2>
          <span className="rounded-full bg-primary/10 px-2 py-0.5 text-xs font-semibold text-primary">
            {data.service_history.length}
          </span>
        </div>

        {data.service_history.length === 0 ? (
          <div className="px-6 py-8 text-center">
            <p className="text-sm text-muted-foreground">Nenhum atendimento finalizado.</p>
          </div>
        ) : (
          <ul className="divide-y divide-border/60">
            {data.service_history.map((entry) => (
              <HistoryRow key={entry.id} entry={entry} />
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
