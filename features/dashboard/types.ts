export interface TopService {
  id: string;
  name: string;
  count: number;
  revenue?: number; // em reais, visivel apenas para perfis financeiros
}

export interface TodayAppointments {
  total: number;
  confirmed: number;
  pending: number;
  completed: number;
}

export interface RevenueByPaymentMethod {
  dinheiro: number;
  pix: number;
  cartao: number;
  [key: string]: number;
}

export type BirthdayPeriod = "week" | "today";

export interface DashboardBirthday {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  birth_day: number;
  birth_month: number;
  birth_year: number | null;
  occurrence_date: string;
}

export interface DashboardMetrics {
  can_view_financials: boolean;
  total_sales: number;
  total_revenue?: number; // em reais
  total_services: number;
  total_customers: number;
  revenue_by_payment_method?: RevenueByPaymentMethod;
  today_appointments: TodayAppointments;
  top_services: TopService[];
  revenue_this_month?: number; // em reais
  revenue_this_week?: number; // em reais
  revenue_today?: number; // em reais
  birthdays: DashboardBirthday[];
  generated_at: string; // ISO 8601 UTC
}
