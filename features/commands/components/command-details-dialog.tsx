"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { CircleDollarSign, Eye, Plus, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { CommandDetailsResponse } from "../types";

async function fetchCommandDetails(id: string): Promise<CommandDetailsResponse> {
  const res = await fetch(`/api/commands/${id}`);
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: "unknown_error" }));
    throw new Error(err.error || `HTTP ${res.status}`);
  }
  return res.json();
}

function formatCurrency(value: number): string {
  return value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function formatTime(isoString: string): string {
  return new Date(isoString).toLocaleTimeString("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "America/Sao_Paulo",
  });
}

interface CommandDetailsDialogProps {
  commandId: string;
  trigger: React.ReactNode;
}

export function CommandDetailsDialog({ commandId, trigger }: CommandDetailsDialogProps) {
  const [isOpen, setIsOpen] = useState(false);
  const { data, isLoading, error } = useQuery<CommandDetailsResponse, Error>({
    queryKey: ["command", "details", commandId],
    queryFn: () => fetchCommandDetails(commandId),
    enabled: isOpen,
  });

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        className="inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:underline"
      >
        {trigger}
      </button>

      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <CircleDollarSign className="size-5 text-primary" />
            Detalhes da comanda
          </DialogTitle>
        </DialogHeader>

        {isLoading ? (
          <div className="space-y-3 animate-pulse">
            <div className="h-4 bg-gray-200 rounded w-1/2" />
            <div className="h-20 bg-gray-200 rounded" />
          </div>
        ) : error ? (
          <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-center">
            <p className="text-sm text-red-600">{error.message}</p>
          </div>
        ) : data ? (
          <div className="space-y-4">
            <div className="rounded-lg border bg-muted/30 p-3">
              <p className="text-sm font-semibold">
                {data.customer?.name ?? "Cliente não identificado"}
              </p>
              {data.customer?.phone && (
                <p className="text-xs text-muted-foreground">{data.customer.phone}</p>
              )}
              <p className="text-xs text-muted-foreground mt-1">
                Aberta às {formatTime(data.open_time)} ·{" "}
                {formatCurrency(data.total_amount)}
              </p>
            </div>

            <div>
              <h3 className="text-sm font-semibold mb-2">Itens</h3>
              {data.items.length === 0 ? (
                <p className="text-sm text-muted-foreground">Nenhum serviço adicionado.</p>
              ) : (
                <ul className="divide-y divide-border/60 rounded-lg border">
                  {data.items.map((item) => (
                    <li
                      key={item.id}
                      className="flex items-center justify-between px-3 py-2 text-sm"
                    >
                      <div>
                        <p className="font-medium">{item.service.name}</p>
                        {item.employee && (
                          <p className="text-xs text-muted-foreground">
                            {item.employee.name}
                          </p>
                        )}
                      </div>
                      <span className="font-semibold tabular-nums">
                        {formatCurrency(item.price)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="flex items-center justify-between pt-2 border-t">
              <span className="text-sm font-semibold">Total</span>
              <span className="text-lg font-bold tabular-nums">
                {formatCurrency(data.total_amount)}
              </span>
            </div>
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
