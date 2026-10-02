import type { BusinessType, VisualTheme } from "@/features/establishment-theme/theme";

export interface PublicService {
  public_id: number;
  name: string;
  price: number;
  promotional_price: number | null;
  duration_minutes: number;
  description: string | null;
  category: string | null;
}

export interface PublicProfessional {
  public_id: number;
  name: string;
  avatar_url: string | null;
}

export interface BookingConfigPublic {
  max_advance_days: number;
  open_weekdays: number[]; // 0=Dom ... 6=Sáb
}

export interface PublicSalonResponse {
  salon: {
    id: string;
    name: string;
    business_type: BusinessType;
    visual_theme: VisualTheme;
  };
  services: PublicService[];
  professionals: PublicProfessional[];
  booking: BookingConfigPublic;
}

export interface CustomerLookupResponse {
  found: boolean;
  name?: string;
}

export interface PublicSlot {
  start_time: string;
  end_time: string;
  employee_public_id: number;
}

export type ScheduleRowStatus = "free" | "busy" | "unavailable";

export interface ScheduleRow {
  start_time: string;
  status: ScheduleRowStatus;
  employee_public_id?: number; // presente quando status = "free"
}

export interface DaySchedule {
  service_minutes: number;
  step_minutes: number;
  rows: ScheduleRow[];
}

export interface CreateBookingPayload {
  salonId: string;
  customer: { name: string; phone: string };
  service_id: number;
  employee_id: number | null; // null => sem preferência
  start_time: string;
  turnstileToken: string;
}

export interface CreateBookingResponse {
  public_id: number;
  status: "Pendente";
  start_time: string;
  salon_name: string;
}

export const NO_PREFERENCE = -1;

// Estado do wizard de agendamento (compartilhado entre os passos).
export interface BookingState {
  phone: string;
  customerName: string;
  customerFound: boolean;
  serviceId: number | null;
  employeeId: number | null; // null => sem preferência
  date: string | null;
  startTime: string | null;
}
