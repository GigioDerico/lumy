import type { LucideIcon } from "lucide-react";

export type CaixaTone = "default" | "success" | "danger" | "info" | "warning";

export interface CaixaMetricCard {
  title: string;
  value: string;
  helper?: string;
  icon: LucideIcon;
  tone?: CaixaTone;
}

export interface CaixaActionState {
  selectedCommandId: string | null;
}
