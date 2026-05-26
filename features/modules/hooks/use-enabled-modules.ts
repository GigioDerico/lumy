"use client";

import { useContext } from "react";
import { EnabledModulesContext } from "../context/enabled-modules-context";

export function useEnabledModules(): Set<string> {
  return useContext(EnabledModulesContext);
}

export function useIsModuleEnabled(key: string): boolean {
  return useEnabledModules().has(key);
}
