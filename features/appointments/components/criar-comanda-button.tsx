"use client";

import { ClipboardPlus } from "lucide-react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import type { AppointmentStatus } from "../types";

const INELIGIBLE_STATUSES: AppointmentStatus[] = ["Cancelado", "Finalizado"];

interface CreateComandaResult {
  id: string;
  publicId: number;
  cmdNumber: string;
}

async function createFromAppointment(appointmentId: string): Promise<CreateComandaResult> {
  const res = await fetch("/api/comandas/from-appointment", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ appointmentId }),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: "unknown_error" }));
    throw new Error((err as { error?: string }).error ?? `HTTP ${res.status}`);
  }
  return res.json() as Promise<CreateComandaResult>;
}

interface CriarComandaButtonProps {
  appointmentId: string;
  appointmentStatus: AppointmentStatus;
  existingComandaId?: string | null;
  existingCmdNumber?: string | null;
}

export function CriarComandaButton({
  appointmentId,
  appointmentStatus,
  existingComandaId,
  existingCmdNumber,
}: CriarComandaButtonProps) {
  const queryClient = useQueryClient();

  const mutation = useMutation<CreateComandaResult, Error, string>({
    mutationFn: createFromAppointment,
    onSuccess: (data) => {
      void queryClient.invalidateQueries({ queryKey: ["comandas", "board"] });
      toast.success(`Comanda ${data.cmdNumber} criada com sucesso!`);
    },
    onError: (err) => {
      if (err.message === "duplicate_command") {
        toast.error("Este agendamento já possui uma comanda vinculada.");
      } else if (err.message === "APPOINTMENT_NOT_ELIGIBLE") {
        toast.error("Agendamento cancelado ou finalizado não pode gerar comanda.");
      } else {
        toast.error("Erro ao criar comanda.");
      }
    },
  });

  const isIneligible = INELIGIBLE_STATUSES.includes(appointmentStatus);
  const hasExisting = Boolean(existingComandaId);
  const isDisabled = isIneligible || hasExisting || mutation.isPending;

  if (isIneligible) return null;

  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      className="min-h-[44px] gap-1.5 text-xs"
      disabled={isDisabled}
      onClick={() => mutation.mutate(appointmentId)}
      title={hasExisting ? `Comanda ${existingCmdNumber ?? "já criada"}` : "Criar Comanda"}
    >
      <ClipboardPlus className="size-3.5" />
      {hasExisting ? existingCmdNumber ?? "Comanda criada" : "Criar Comanda"}
    </Button>
  );
}
