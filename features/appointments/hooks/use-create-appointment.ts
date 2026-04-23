"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import type { CreateAppointmentPayload, CreatedAppointment } from "../types";

async function createAppointment(payload: CreateAppointmentPayload): Promise<CreatedAppointment> {
  const response = await fetch("/api/appointments", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  if (response.status === 400) throw new Error("validation_error");
  if (response.status === 401) throw new Error("unauthorized");
  if (response.status === 403) throw new Error("forbidden");
  if (response.status === 404) {
    const body = (await response.json().catch(() => ({}))) as { error?: string };
    throw new Error(body.error ?? "not_found");
  }
  if (response.status === 409) throw new Error("appointment_conflict");
  if (!response.ok) throw new Error("create_appointment_error");

  return response.json() as Promise<CreatedAppointment>;
}

export function useCreateAppointment() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: createAppointment,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["appointments"] });
      void queryClient.invalidateQueries({ queryKey: ["availability"] });
    },
  });
}
