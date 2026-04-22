import { useMutation, useQueryClient } from "@tanstack/react-query";

import type { UpdateAppointmentPayload, UpdatedAppointment } from "../types";

export function useUpdateAppointment(appointmentId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: UpdateAppointmentPayload): Promise<UpdatedAppointment> => {
      const res = await fetch(`/api/appointments/${appointmentId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error ?? "update_appointment_error");
      }
      return res.json() as Promise<UpdatedAppointment>;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["appointments"] });
    },
  });
}
