export interface DayConfig {
  weekday: number; // 0=Dom ... 6=Sáb
  is_open: boolean;
  block1_start: string | null; // "HH:MM"
  block1_end: string | null;
  block2_start: string | null;
  block2_end: string | null;
}

export interface BookingConfig {
  days: DayConfig[]; // sempre 7, ordenado 0..6
  max_advance_days: number;
}

export const WEEKDAY_LABELS = [
  "Domingo",
  "Segunda",
  "Terça",
  "Quarta",
  "Quinta",
  "Sexta",
  "Sábado",
] as const;
