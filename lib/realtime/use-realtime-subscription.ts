"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef } from "react";

import { createBrowserClient } from "@/lib/supabase/browser";

type RealtimeSubscriptionConfig = {
  table: string;
  schema?: string;
  filter?: string;
  queryKeys: readonly (string | number)[];
};

function useRealtimeSubscription(configs: RealtimeSubscriptionConfig[]) {
  const queryClient = useQueryClient();
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const supabase = createBrowserClient();
    const channel = supabase.channel("realtime-data-sync");

    const pendingKeys = new Set<string>();

    function flushInvalidations() {
      if (pendingKeys.size === 0) return;
      const keys = Array.from(pendingKeys);
      pendingKeys.clear();
      for (const serialized of keys) {
        const parsed = JSON.parse(serialized) as readonly (string | number)[];
        queryClient.invalidateQueries({ queryKey: parsed });
      }
    }

    function scheduleInvalidation(queryKeys: readonly (string | number)[]) {
      pendingKeys.add(JSON.stringify(queryKeys));
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
      debounceTimerRef.current = setTimeout(flushInvalidations, 300);
    }

    for (const config of configs) {
      channel.on(
        "postgres_changes",
        {
          event: "*",
          schema: config.schema ?? "public",
          table: config.table,
          filter: config.filter,
        },
        () => {
          scheduleInvalidation(config.queryKeys);
        }
      );
    }

    channel.subscribe((status: string) => {
      if (status === "SUBSCRIBED") {
        console.info("[realtime] connected");
      } else if (status === "CHANNEL_ERROR") {
        console.warn("[realtime] subscription error");
      } else if (status === "TIMED_OUT") {
        console.warn("[realtime] subscription timed out");
      }
    });

    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
      supabase.removeChannel(channel);
    };
  }, [configs, queryClient]);
}

export { useRealtimeSubscription };
export type { RealtimeSubscriptionConfig };
