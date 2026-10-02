"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef } from "react";

/** Refreshes server layout data after navigation and when a tab becomes active. */
export function ThemeRefresh() {
  const pathname = usePathname();
  const router = useRouter();
  const previousPath = useRef<string | null>(null);
  const lastRefreshedPath = useRef<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (previousPath.current === null) {
      previousPath.current = pathname;
      return;
    }
    if (previousPath.current === pathname) return;

    previousPath.current = pathname;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      timer.current = null;
      if (
        document.visibilityState === "visible" &&
        lastRefreshedPath.current !== pathname
      ) {
        lastRefreshedPath.current = pathname;
        router.refresh();
      }
    }, 120);

    return () => {
      if (timer.current) {
        clearTimeout(timer.current);
        timer.current = null;
      }
    };
  }, [pathname, router]);

  useEffect(() => {
    let wasHidden = document.visibilityState === "hidden";
    const handleVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        wasHidden = true;
        return;
      }
      if (!wasHidden) return;
      wasHidden = false;
      if (timer.current) {
        clearTimeout(timer.current);
        timer.current = null;
      }
      lastRefreshedPath.current = pathname;
      router.refresh();
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () =>
      document.removeEventListener("visibilitychange", handleVisibilityChange);
  }, [pathname, router]);

  return null;
}
