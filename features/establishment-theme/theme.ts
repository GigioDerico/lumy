export const BUSINESS_TYPES = ["salon", "barbershop", "mixed"] as const;
export const VISUAL_THEMES = ["salon", "barbershop"] as const;

export type BusinessType = (typeof BUSINESS_TYPES)[number];
export type VisualTheme = (typeof VISUAL_THEMES)[number];

export const DEFAULT_BUSINESS_TYPE: BusinessType = "salon";
export const DEFAULT_VISUAL_THEME: VisualTheme = "salon";

export const BUSINESS_TYPE_LABELS: Record<BusinessType, string> = {
  salon: "Salão de beleza",
  barbershop: "Barbearia",
  mixed: "Ambos",
};

/** The fixed, approved palettes. Never accept custom CSS from persisted data. */
export const THEME_CATALOG = {
  salon: {
    name: "Lumy Salão",
    colors: {
      primary: "#6F2D5C",
      primaryHover: "#5A234A",
      highlight: "#F7EFF3",
      commandSurface: "#FFF7ED",
      background: "#FAF7F5",
      card: "#FFFFFF",
      foreground: "#1F2937",
      mutedForeground: "#667085",
      border: "#E7E1DC",
      decorative: "#E96A8D",
    },
  },
  barbershop: {
    name: "Lumy Barbearia",
    colors: {
      primary: "#155E63",
      primaryHover: "#10494D",
      highlight: "#EAF4F3",
      commandSurface: "#F0F6F5",
      background: "#F5F7F7",
      card: "#FFFFFF",
      foreground: "#20272B",
      mutedForeground: "#59666B",
      border: "#DCE4E4",
      decorative: "#B38A50",
    },
  },
} as const;

export function resolveVisualTheme(value: unknown): VisualTheme {
  return value === "barbershop" ? "barbershop" : DEFAULT_VISUAL_THEME;
}

export function getSuggestedTheme(type: BusinessType): VisualTheme {
  return type === "barbershop" ? "barbershop" : DEFAULT_VISUAL_THEME;
}
