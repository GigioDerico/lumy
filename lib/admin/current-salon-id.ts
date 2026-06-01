import { getViewerContext } from "@/lib/supabase/get-viewer-context";

// Derives from the cached getViewerContext() — see that file for why.
export async function getCurrentSalonId(): Promise<string | null> {
  const ctx = await getViewerContext();
  return ctx?.salonId ?? null;
}
