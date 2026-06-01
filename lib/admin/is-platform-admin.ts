import { getViewerContext } from "@/lib/supabase/get-viewer-context";

// Derives from the cached getViewerContext() — see that file for why.
// Requires both the platform-admin flag and an active profile (previous behavior).
export async function isPlatformAdmin(): Promise<boolean> {
  const ctx = await getViewerContext();
  return Boolean(ctx?.isPlatformAdmin && ctx?.isActive);
}
