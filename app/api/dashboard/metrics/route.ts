import { type NextRequest, NextResponse } from "next/server";

import { createServerClient, createServiceRoleClient } from "@/lib/supabase/server";
import type { BirthdayPeriod, DashboardBirthday, DashboardMetrics, RevenueByPaymentMethod, TopService } from "@/features/dashboard/types";

type RawTopService = {
  id: string;
  name: string;
  count: number;
  revenue: number; // centavos
};

type RawMetrics = {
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

type RpcError = {
  code?: string;
  message?: string;
};

const centsToReais = (cents: number) => Math.round(cents) / 100;

function getBirthdayPeriod(request: NextRequest): BirthdayPeriod {
  return request.nextUrl.searchParams.get("birthdayPeriod") === "today" ? "today" : "week";
}

function isMissingNewMetricsSignature(error: RpcError): boolean {
  return error.code === "PGRST202" && (error.message ?? "").includes("p_birthday_period");
}

export async function GET(request: NextRequest) {
  const supabase = await createServerClient();
  const {
    data: { user },
    error: sessionError,
  } = await supabase.auth.getUser();

  if (sessionError || !user) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const adminClient = createServiceRoleClient();

  const { data: profile, error: profileError } = await adminClient
    .from("profiles")
    .select("role, salon_id")
    .eq("user_id", user.id)
    .maybeSingle<{ role: string; salon_id: string }>();

  if (profileError || !profile) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  if (profile.role !== "admin") {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  try {
    let { data: raw, error: rpcError } = await adminClient.rpc("get_dashboard_metrics", {
      p_salon_id: profile.salon_id,
      p_birthday_period: getBirthdayPeriod(request),
    });

    if (rpcError && isMissingNewMetricsSignature(rpcError)) {
      const fallback = await adminClient.rpc("get_dashboard_metrics", {
        p_salon_id: profile.salon_id,
      });

      raw = fallback.data;
      rpcError = fallback.error;
    }

    if (rpcError) throw rpcError;

    const metrics = raw as RawMetrics;

    const revenueByMethod: RevenueByPaymentMethod = {
      dinheiro: centsToReais(metrics.revenue_by_payment_method_cents?.dinheiro ?? 0),
      pix: centsToReais(metrics.revenue_by_payment_method_cents?.pix ?? 0),
      cartao: centsToReais(metrics.revenue_by_payment_method_cents?.cartao ?? 0),
    };

    // Include any additional payment methods beyond the standard three
    for (const [method, cents] of Object.entries(
      metrics.revenue_by_payment_method_cents ?? {}
    )) {
      if (!(method in revenueByMethod)) {
        revenueByMethod[method] = centsToReais(cents);
      }
    }

    const topServices: TopService[] = (metrics.top_services_cents ?? []).map((s) => ({
      id: s.id,
      name: s.name,
      count: s.count,
      revenue: centsToReais(s.revenue),
    }));

    const response: DashboardMetrics = {
      total_sales: metrics.total_sales,
      total_revenue: centsToReais(metrics.total_revenue_cents),
      total_services: metrics.total_services,
      total_customers: metrics.total_customers,
      revenue_by_payment_method: revenueByMethod,
      today_appointments: metrics.today_appointments,
      top_services: topServices,
      birthdays: metrics.birthdays ?? [],
      revenue_this_month: centsToReais(metrics.revenue_this_month_cents),
      revenue_this_week: centsToReais(metrics.revenue_this_week_cents),
      revenue_today: centsToReais(metrics.revenue_today_cents),
      generated_at: new Date().toISOString(),
    };

    return NextResponse.json(response);
  } catch {
    return NextResponse.json({ error: "internal_error" }, { status: 500 });
  }
}
