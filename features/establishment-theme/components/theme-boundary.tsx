import type { ReactNode } from "react";
import type { VisualTheme } from "../theme";

/** CSS scope only: safe for isolated previews, with no document side effects. */
export function ThemeBoundary({
  theme,
  children,
}: {
  theme: VisualTheme;
  children: ReactNode;
}) {
  return (
    <div data-visual-theme={theme} className="contents">
      {children}
    </div>
  );
}
