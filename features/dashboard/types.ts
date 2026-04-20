export interface TopService {
  id: string;
  name: string;
  count: number;
  revenue: number; // em reais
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

export interface DashboardMetrics {
  total_sales: number;
  total_revenue: number; // em reais
  total_services: number;
  total_customers: number;
  revenue_by_payment_method: RevenueByPaymentMethod;
  today_appointments: TodayAppointments;
  top_services: TopService[];
  revenue_this_month: number; // em reais
  revenue_this_week: number; // em reais
  revenue_today: number; // em reais
  generated_at: string; // ISO 8601 UTC
}
