"use client";

import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";

import { createBrowserClient } from "@/lib/supabase/browser";

export function useComandasRealtime(salonId: string) {
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!salonId) return;

    const supabase = createBrowserClient();
    const channel = supabase
      .channel(`comandas:${salonId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "cashier_tickets",
          filter: `salon_id=eq.${salonId}`,
        },
        () => {
          void queryClient.invalidateQueries({ queryKey: ["comandas", "board"] });
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [salonId, queryClient]);
}
