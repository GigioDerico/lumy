"use client";

import { Button } from "@/components/ui/button";
import { useRegistrarChegada } from "../hooks/use-registrar-chegada";

interface RegistrarChegadaButtonProps {
  appointmentId: string;
}

export function RegistrarChegadaButton({ appointmentId }: RegistrarChegadaButtonProps) {
  const mutation = useRegistrarChegada();

  return (
    <Button
      size="sm"
      onClick={() => mutation.mutate({ appointment_id: appointmentId })}
      disabled={mutation.isPending}
      className="min-h-[44px] min-w-[44px] touch-manipulation"
      aria-label="Registrar chegada do cliente"
    >
      {mutation.isPending ? "Registrando..." : "Chegada"}
    </Button>
  );
}
