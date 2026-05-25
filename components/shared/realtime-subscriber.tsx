"use client";

import { useMemo } from "react";

import { useRealtimeSubscription } from "@/lib/realtime/use-realtime-subscription";

function RealtimeSubscriber({ salonId }: { salonId: string }) {
  const configs = useMemo(
    () => [
      {
        table: "cashier_tickets",
        filter: `salon_id=eq.${salonId}`,
        queryKeys: ["dashboard"] as const,
      },
      {
        table: "cashier_tickets",
        filter: `salon_id=eq.${salonId}`,
        queryKeys: ["comandas", "board"] as const,
      },
      {
        table: "cashier_tickets",
        filter: `salon_id=eq.${salonId}`,
        queryKeys: ["mobile", "comandas"] as const,
      },
      {
        table: "cashier_ticket_items",
        filter: `salon_id=eq.${salonId}`,
        queryKeys: ["comandas", "board"] as const,
      },
      {
        table: "cashier_ticket_items",
        filter: `salon_id=eq.${salonId}`,
        queryKeys: ["mobile", "comandas"] as const,
      },
      {
        table: "payment_records",
        filter: `salon_id=eq.${salonId}`,
        queryKeys: ["dashboard"] as const,
      },
    ],
    [salonId]
  );

  useRealtimeSubscription(configs);

  return null;
}

export { RealtimeSubscriber };
