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

// Normaliza a forma de pagamento para a chave canônica usada na UI
// (ex.: "Cartão" -> "cartao", "PIX" -> "pix", "Dinheiro" -> "dinheiro").
function normalizePaymentMethod(method: string): string {
  return method
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim();
}

function buildRevenueByMethod(metrics: RawDashboardMetrics): RevenueByPaymentMethod {
  const revenueByMethodCents: Record<string, number> = {
    dinheiro: 0,
    pix: 0,
    cartao: 0,
  };

  for (const [method, cents] of Object.entries(
    metrics.revenue_by_payment_method_cents ?? {}
  )) {
    const key = normalizePaymentMethod(method);
    revenueByMethodCents[key] = (revenueByMethodCents[key] ?? 0) + (cents ?? 0);
  }

  const revenueByMethod: RevenueByPaymentMethod = {} as RevenueByPaymentMethod;
  for (const [key, cents] of Object.entries(revenueByMethodCents)) {
    revenueByMethod[key] = centsToReais(cents);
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
