"use client";

import { useState } from "react";
import { Check, ChevronDown } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { useUpdateCommandStatus } from "../hooks/use-update-command-status";
import type { CommandStatus } from "../types";

const STATUS_OPTIONS: { value: CommandStatus; label: string; color: string }[] = [
  { value: "em_aberto", label: "Em aberto", color: "bg-yellow-100 text-yellow-800" },
  { value: "em_atendimento", label: "Em atendimento", color: "bg-blue-100 text-blue-800" },
  { value: "aguardando_pagamento", label: "Aguardando pagamento", color: "bg-purple-100 text-purple-800" },
  { value: "finalizada", label: "Finalizada", color: "bg-green-100 text-green-800" },
  { value: "cancelada", label: "Cancelada", color: "bg-red-100 text-red-800" },
];

interface CommandStatusDropdownProps {
  commandId: string;
  currentStatus: CommandStatus;
}

export function CommandStatusDropdown({ commandId, currentStatus }: CommandStatusDropdownProps) {
  const mutation = useUpdateCommandStatus();
  const [isOpen, setIsOpen] = useState(false);

  const currentOption = STATUS_OPTIONS.find((s) => s.value === currentStatus) ?? STATUS_OPTIONS[0];

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          disabled={mutation.isPending}
          className={`min-h-[44px] min-w-[44px] gap-1 touch-manipulation ${currentOption.color}`}
        >
          {currentOption.label}
          <ChevronDown className="size-3.5" />
        </Button>
      </DialogTrigger>

      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>Alterar status da comanda</DialogTitle>
        </DialogHeader>
        <div className="flex flex-col gap-2 py-2">
          {STATUS_OPTIONS.map((option) => (
            <button
              key={option.value}
              type="button"
              onClick={() => {
                if (option.value !== currentStatus) {
                  mutation.mutate({ command_id: commandId, status: option.value });
                }
                setIsOpen(false);
              }}
              className={`flex items-center justify-between rounded-lg border px-4 py-3 text-left transition-colors hover:bg-muted/50 ${
                option.value === currentStatus ? "border-primary bg-primary/5" : "border-border"
              }`}
            >
              <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${option.color}`}>
                {option.label}
              </span>
              {option.value === currentStatus && <Check className="size-4 text-primary" />}
            </button>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
