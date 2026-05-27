import assert from "node:assert/strict";

import { buildDashboardMetricsResponse, type RawDashboardMetrics } from "./build-dashboard-metrics";

const rawMetrics: RawDashboardMetrics = {
  total_sales: 12,
  total_revenue_cents: 123456,
  total_services: 18,
  total_customers: 45,
  revenue_by_payment_method_cents: {
    dinheiro: 10000,
    pix: 20000,
    cartao: 30000,
  },
  today_appointments: {
    total: 7,
    confirmed: 3,
    pending: 2,
    completed: 2,
  },
  top_services_cents: [
    {
      id: "svc-1",
      name: "Corte",
      count: 8,
      revenue: 80000,
    },
  ],
  birthdays: [],
  revenue_this_month_cents: 900000,
  revenue_this_week_cents: 250000,
  revenue_today_cents: 80000,
};

const adminResponse = buildDashboardMetricsResponse(rawMetrics, true);

assert.equal(adminResponse.can_view_financials, true);
assert.equal(adminResponse.total_revenue, 1234.56);
assert.equal(adminResponse.revenue_today, 800);
assert.equal(adminResponse.revenue_by_payment_method?.pix, 200);
assert.equal(adminResponse.top_services[0]?.revenue, 800);

const receptionistResponse = buildDashboardMetricsResponse(rawMetrics, false);

assert.equal(receptionistResponse.can_view_financials, false);
assert.equal(receptionistResponse.total_sales, 12);
assert.equal(receptionistResponse.today_appointments.total, 7);
assert.equal(receptionistResponse.total_customers, 45);
assert.equal("total_revenue" in receptionistResponse, false);
assert.equal("revenue_today" in receptionistResponse, false);
assert.equal("revenue_this_week" in receptionistResponse, false);
assert.equal("revenue_this_month" in receptionistResponse, false);
assert.equal("revenue_by_payment_method" in receptionistResponse, false);
assert.equal("revenue" in (receptionistResponse.top_services[0] ?? {}), false);

console.log("dashboard metrics redaction ok");
