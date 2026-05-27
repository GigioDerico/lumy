import type { DashboardBirthday, DashboardMetrics, RevenueByPaymentMethod, TopService } from "../types";

export type RawTopService = {
  id: string;
  name: string;
  count: number;
  revenue: number; // centavos
};

export type RawDashboardMetrics = {
  total_sales: number;
  total_revenue_cents: number;
  total_services: number;
  total_customers: number;
  revenue_by_payment_method_cents: Record<string, number>;
  today_appointments: {
    total: number;
    confirmed: number;
    pending: number;
    completed: number;
  };
  top_services_cents: RawTopService[];
  birthdays: DashboardBirthday[];
  revenue_this_month_cents: number;
  revenue_this_week_cents: number;
  revenue_today_cents: number;
};

const centsToReais = (cents: number) => Math.round(cents) / 100;

function buildRevenueByMethod(metrics: RawDashboardMetrics): RevenueByPaymentMethod {
  const revenueByMethod: RevenueByPaymentMethod = {
    dinheiro: centsToReais(metrics.revenue_by_payment_method_cents?.dinheiro ?? 0),
    pix: centsToReais(metrics.revenue_by_payment_method_cents?.pix ?? 0),
    cartao: centsToReais(metrics.revenue_by_payment_method_cents?.cartao ?? 0),
  };

  for (const [method, cents] of Object.entries(
    metrics.revenue_by_payment_method_cents ?? {}
  )) {
    if (!(method in revenueByMethod)) {
      revenueByMethod[method] = centsToReais(cents);
    }
  }

  return revenueByMethod;
}

export function buildDashboardMetricsResponse(
  metrics: RawDashboardMetrics,
  canViewFinancials: boolean
): DashboardMetrics {
  const topServices: TopService[] = (metrics.top_services_cents ?? []).map((service) => ({
    id: service.id,
    name: service.name,
    count: service.count,
    ...(canViewFinancials ? { revenue: centsToReais(service.revenue) } : {}),
  }));

  return {
    can_view_financials: canViewFinancials,
    total_sales: metrics.total_sales,
    total_services: metrics.total_services,
    total_customers: metrics.total_customers,
    today_appointments: metrics.today_appointments,
    top_services: topServices,
    birthdays: metrics.birthdays ?? [],
    generated_at: new Date().toISOString(),
    ...(canViewFinancials
      ? {
          total_revenue: centsToReais(metrics.total_revenue_cents),
          revenue_by_payment_method: buildRevenueByMethod(metrics),
          revenue_this_month: centsToReais(metrics.revenue_this_month_cents),
          revenue_this_week: centsToReais(metrics.revenue_this_week_cents),
          revenue_today: centsToReais(metrics.revenue_today_cents),
        }
      : {}),
  };
}
