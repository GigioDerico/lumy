// features/catalog/shared/components/view-toggle.tsx
"use client";

import { LayoutGrid, List } from "lucide-react";

interface ViewToggleProps {
  view: "grid" | "list";
  onChange: (view: "grid" | "list") => void;
}

export function ViewToggle({ view, onChange }: ViewToggleProps) {
  return (
    <div className="flex overflow-hidden rounded-lg border border-border text-sm">
      <button
        type="button"
        onClick={() => onChange("grid")}
        className={`flex min-h-[44px] items-center gap-1.5 px-3 py-1.5 transition-colors ${
          view === "grid"
            ? "bg-primary text-primary-foreground"
            : "text-muted-foreground hover:bg-muted"
        }`}
        aria-label="Visualização em cards"
      >
        <LayoutGrid className="size-4" />
        <span className="hidden sm:inline">Cards</span>
      </button>
      <button
        type="button"
        onClick={() => onChange("list")}
        className={`flex min-h-[44px] items-center gap-1.5 px-3 py-1.5 transition-colors ${
          view === "list"
            ? "bg-primary text-primary-foreground"
            : "text-muted-foreground hover:bg-muted"
        }`}
        aria-label="Visualização em lista"
      >
        <List className="size-4" />
        <span className="hidden sm:inline">Lista</span>
      </button>
    </div>
  );
}
