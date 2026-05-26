"use client";

import type { ReactNode } from "react";
import { useIsModuleEnabled } from "../hooks/use-enabled-modules";

export function ModuleGuard({
  moduleKey,
  children,
  fallback = null,
}: {
  moduleKey: string;
  children: ReactNode;
  fallback?: ReactNode;
}) {
  if (!useIsModuleEnabled(moduleKey)) return <>{fallback}</>;
  return <>{children}</>;
}
