"use client";

import { createContext, useContext } from "react";

type SalonInfo = {
  salonId: string | null;
  salonName: string | null;
};

const SalonContext = createContext<SalonInfo>({ salonId: null, salonName: null });

export function SalonProvider({
  value,
  children,
}: {
  value: SalonInfo;
  children: React.ReactNode;
}) {
  return <SalonContext.Provider value={value}>{children}</SalonContext.Provider>;
}

export function useSalon(): SalonInfo {
  return useContext(SalonContext);
}
