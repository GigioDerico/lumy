"use client";
import { useMutation } from "@tanstack/react-query";
import type { CreateBookingPayload, CreateBookingResponse } from "../types";

export function useCreatePublicBooking() {
  return useMutation({
    mutationFn: async (payload: CreateBookingPayload) => {
      const res = await fetch("/api/public/appointments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (res.status === 409) throw new Error("slot_taken");
      if (!res.ok) throw new Error("booking_error");
      return res.json() as Promise<CreateBookingResponse>;
    },
  });
}
