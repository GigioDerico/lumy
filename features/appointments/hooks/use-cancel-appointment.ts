"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import type { CancelAppointmentResponse } from "../types";
import { PENDING_REQUESTS_KEY } from "./use-pending-requests";

async function cancelAppointment(publicId: number): Promise<CancelAppointmentResponse> {
  const res = await fetch(`/api/appointments/${publicId}/cancel`, { method: "PATCH" });
  if (res.status === 401) throw new Error("unauthorized");
  if (res.status === 403) throw new Error("forbidden");
  if (res.status === 404) throw new Error("not_found");
  if (res.status === 409) throw new Error("invalid_status_transition");
  if (!res.ok) throw new Error("cancel_appointment_error");
  return res.json() as Promise<CancelAppointmentResponse>;
}

export function useCancelAppointment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: cancelAppointment,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["appointments"] });
      void queryClient.invalidateQueries({ queryKey: PENDING_REQUESTS_KEY });
      void queryClient.invalidateQueries({ queryKey: ["availability"] });
    },
  });
}
