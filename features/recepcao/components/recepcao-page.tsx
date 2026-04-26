"use client";

import { useRecepcao } from "../hooks/use-recepcao";
import { RegistrarChegadaButton } from "./registrar-chegada-button";
import { DesfazerChegadaButton } from "./desfazer-chegada-button";
import { CommandStatusDropdown } from "./command-status-dropdown";
import { NewCommandDialog, OpenCommandsList } from "@/features/commands";
import type { RecepcaoItem } from "../types";

function StatusBadge({ status }: { status: string }) {
  const styles: Record<string, string> = {
    aguardando: "bg-yellow-100 text-yellow-800 border-yellow-200",
    atrasado: "bg-red-100 text-red-800 border-red-200",
    chegada_registrada: "bg-green-100 text-green-800 border-green-200",
    em_atendimento: "bg-blue-100 text-blue-800 border-blue-200",
    finalizado: "bg-gray-100 text-gray-600 border-gray-200",
    cancelado: "bg-gray-100 text-gray-400 border-gray-200 line-through",
  };

  const labels: Record<string, string> = {
    aguardando: "Aguardando",
    atrasado: "Atrasado",
    chegada_registrada: "Chegou",
    em_atendimento: "Em atendimento",
    finalizado: "Finalizado",
    cancelado: "Cancelado",
  };

  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium border ${styles[status] || styles.aguardando}`}
    >
      {labels[status] || status}
    </span>
  );
}

function RecepcaoCard({ item }: { item: RecepcaoItem }) {
  const isAppointment = item.type === "appointment";
  const isInactive = item.operational_status === "finalizado" || item.operational_status === "cancelado";
  const canRegister = isAppointment && !isInactive && !item.arrived_at;
  const canUndo = isAppointment && !isInactive && !!item.arrived_at;
  const canChangeStatus = !isAppointment && !isInactive;

  return (
    <div
      className={`relative rounded-lg border p-4 shadow-sm transition-shadow hover:shadow-md ${
        isInactive ? "opacity-60 bg-gray-50" : "bg-white"
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="text-base font-semibold text-gray-900 truncate">
              {item.customer.name}
            </h3>
            <StatusBadge status={item.operational_status} />
            {!isAppointment && (
              <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium bg-purple-50 text-purple-700 border border-purple-100">
                Comanda
              </span>
            )}
          </div>
          {item.customer.phone && (
            <p className="text-sm text-gray-500 mt-0.5">{item.customer.phone}</p>
          )}
        </div>
      </div>

      <div className="mt-3 space-y-1">
        <div className="flex items-center justify-between text-sm">
          <span className="text-gray-500">Serviço</span>
          <span className="font-medium text-gray-900 truncate max-w-[60%]">
            {item.service.name}
          </span>
        </div>
        <div className="flex items-center justify-between text-sm">
          <span className="text-gray-500">Profissional</span>
          <span className="font-medium text-gray-900 truncate max-w-[60%]">
            {item.professional.name}
          </span>
        </div>
        {isAppointment && item.start_time && (
          <div className="flex items-center justify-between text-sm">
            <span className="text-gray-500">Horário</span>
            <span className="font-medium text-gray-900">
              {new Date(item.start_time).toLocaleTimeString("pt-BR", {
                hour: "2-digit",
                minute: "2-digit",
              })}{" "}
              –{" "}
              {new Date(item.end_time!).toLocaleTimeString("pt-BR", {
                hour: "2-digit",
                minute: "2-digit",
              })}
            </span>
          </div>
        )}
        {!isAppointment && (
          <div className="flex items-center justify-between text-sm">
            <span className="text-gray-500">Tipo</span>
            <span className="font-medium text-purple-700">Walk-in (sem agendamento)</span>
          </div>
        )}
      </div>

      {!isInactive && (
        <div className="mt-4 flex items-center justify-end gap-2">
          {canRegister && <RegistrarChegadaButton appointmentId={item.id} />}
          {canUndo && <DesfazerChegadaButton appointmentId={item.id} />}
          {canChangeStatus && (
            <CommandStatusDropdown commandId={item.id} currentStatus={item.status as "em_aberto" | "em_atendimento" | "aguardando_pagamento" | "finalizada" | "cancelada"} />
          )}
        </div>
      )}
    </div>
  );
}

function SummaryCard({
  label,
  value,
  color,
}: {
  label: string;
  value: number;
  color: string;
}) {
  return (
    <div className={`rounded-lg border p-4 ${color}`}>
      <p className="text-sm font-medium text-gray-600">{label}</p>
      <p className="text-2xl font-bold text-gray-900 mt-1">{value}</p>
    </div>
  );
}

export function RecepcaoPage() {
  const { data, isLoading, error } = useRecepcao();

  if (isLoading) {
    return (
      <div className="space-y-4 animate-pulse">
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="h-24 bg-gray-200 rounded-lg" />
          ))}
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="h-48 bg-gray-200 rounded-lg" />
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-lg border border-red-200 bg-red-50 p-6 text-center">
        <p className="text-red-700 font-medium">Erro ao carregar atendimentos</p>
        <p className="text-red-600 text-sm mt-1">{error.message}</p>
      </div>
    );
  }

  const summary = data?.summary;
  const items = data?.items ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Recepção</h1>
          <p className="text-sm text-gray-500 mt-1">
            Atendimentos do dia — {new Date().toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" })}
          </p>
        </div>
        <NewCommandDialog />
      </div>

      {summary && (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
          <SummaryCard label="Total" value={summary.total} color="bg-white" />
          <SummaryCard label="Aguardando" value={summary.aguardando} color="bg-yellow-50 border-yellow-200" />
          <SummaryCard label="Chegada" value={summary.chegada_registrada} color="bg-green-50 border-green-200" />
          <SummaryCard label="Em atend." value={summary.em_atendimento} color="bg-blue-50 border-blue-200" />
          <SummaryCard label="Finalizados" value={summary.finalizados} color="bg-gray-50 border-gray-200" />
          <SummaryCard label="Cancelados" value={summary.cancelados} color="bg-gray-50 border-gray-200" />
        </div>
      )}

      {items.length === 0 ? (
        <div className="rounded-lg border border-dashed p-12 text-center">
          <p className="text-gray-500 font-medium">Nenhum atendimento para hoje</p>
          <p className="text-gray-400 text-sm mt-1">
            Os agendamentos e comandas do dia aparecerão aqui automaticamente.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {items.map((item) => (
            <RecepcaoCard key={`${item.type}-${item.id}`} item={item} />
          ))}
        </div>
      )}

      <div className="pt-4">
        <OpenCommandsList />
      </div>
    </div>
  );
}
