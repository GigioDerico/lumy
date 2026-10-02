"use client";

import { useLayoutEffect } from "react";
import type { VisualTheme } from "../theme";

// Track live owners rather than a captured attribute from a previous page.
// Map insertion order makes the most recently mounted layout authoritative.
const owners = new Map<symbol, VisualTheme>();

function syncDocumentTheme() {
  const activeTheme = Array.from(owners.values()).at(-1);
  if (activeTheme) {
    document.documentElement.setAttribute("data-visual-theme", activeTheme);
  } else {
    document.documentElement.removeAttribute("data-visual-theme");
  }
}

/** Only page layouts mount this; previews use ThemeBoundary alone. */
export function DocumentThemeSync({ theme }: { theme: VisualTheme }) {
  useLayoutEffect(() => {
    const owner = Symbol("document-theme-owner");
    owners.set(owner, theme);
    syncDocumentTheme();

    return () => {
      owners.delete(owner);
      syncDocumentTheme();
    };
  }, [theme]);

  return null;
}
