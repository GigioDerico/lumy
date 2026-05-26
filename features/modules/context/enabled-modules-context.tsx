"use client";

import { createContext, useMemo, type ReactNode } from "react";

export const EnabledModulesContext = createContext<Set<string>>(new Set());

export function EnabledModulesProvider({
  value,
  children,
}: {
  value: string[];
  children: ReactNode;
}) {
  const set = useMemo(() => new Set(value), [value]);
  return (
    <EnabledModulesContext.Provider value={set}>
      {children}
    </EnabledModulesContext.Provider>
  );
}
