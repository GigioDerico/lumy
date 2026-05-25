"use client";

import { createContext, useContext } from "react";

import type { MobileSession } from "@/lib/mobile/auth";

const MobileSessionContext = createContext<MobileSession | null>(null);

function MobileSessionProvider({
  children,
  session,
}: {
  children: React.ReactNode;
  session: MobileSession;
}) {
  return (
    <MobileSessionContext.Provider value={session}>
      {children}
    </MobileSessionContext.Provider>
  );
}

function useMobileSession(): MobileSession {
  const ctx = useContext(MobileSessionContext);
  if (!ctx) {
    throw new Error("useMobileSession must be used within <MobileSessionProvider>");
  }
  return ctx;
}

export { MobileSessionProvider, useMobileSession };
