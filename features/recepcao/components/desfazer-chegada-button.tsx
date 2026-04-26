"use client";

import { Button } from "@/components/ui/button";
import { useDesfazerChegada } from "../hooks/use-desfazer-chegada";

interface DesfazerChegadaButtonProps {
  appointmentId: string;
}

export function DesfazerChegadaButton({ appointmentId }: DesfazerChegadaButtonProps) {
  const mutation = useDesfazerChegada();

  return (
    <Button
      size="sm"
      variant="outline"
      onClick={() => mutation.mutate({ appointment_id: appointmentId })}
      disabled={mutation.isPending}
      className="min-h-[44px] min-w-[44px] touch-manipulation"
      aria-label="Desfazer chegada do cliente"
    >
      {mutation.isPending ? "Desfazendo..." : "Desfazer"}
    </Button>
  );
}
