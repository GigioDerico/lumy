import { getViewerContext, type ViewerRole } from "./get-viewer-context";

export type { ViewerRole };

// Derives from the cached getViewerContext() — see that file for why.
// Inactive viewers are treated as having no role (previous behavior).
export async function getViewerRole(): Promise<ViewerRole | null> {
  const ctx = await getViewerContext();
  if (!ctx || !ctx.isActive) {
    return null;
  }
  return ctx.role;
}
