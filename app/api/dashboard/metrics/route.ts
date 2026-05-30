import { type NextRequest, NextResponse } from "next/server";

import { buildDashboardMetricsResponse, type RawDashboardMetrics } from "@/features/dashboard/server/build-dashboard-metrics";
import { createServerClient, createServiceRoleClient } from "@/lib/supabase/server";
import type { BirthdayPeriod } from "@/features/dashboard/types";

type RpcError = {
  code?: string;
  message?: string;
};

const ALLOWED_ROLES = ["admin", "receptionist", "professional"] as const;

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
    .select("role, salon_id, is_platform_admin, is_active")
    .eq("user_id", user.id)
    .maybeSingle<{ role: string; salon_id: string; is_platform_admin: boolean; is_active: boolean }>();

  if (profileError || !profile) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  if (!(ALLOWED_ROLES as readonly string[]).includes(profile.role)) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  try {
    const platformAdmin = Boolean(profile.is_platform_admin && profile.is_active);

    let raw: unknown;
    let rpcError: unknown;

    if (platformAdmin) {
      const { data: salons } = await adminClient
        .from("salons")
        .select("id")
        .eq("status", "active");

      const salonIds = (salons ?? []).map((s: { id: string }) => s.id);

      if (salonIds.length === 0) {
        return NextResponse.json(
          buildDashboardMetricsResponse({} as RawDashboardMetrics, true)
        );
      }

      const results = await Promise.all(
        salonIds.map(async (salonId: string) => {
          const result = await adminClient.rpc("get_dashboard_metrics", {
            p_salon_id: salonId,
            p_birthday_period: getBirthdayPeriod(request),
          });

          if (result.error && isMissingNewMetricsSignature(result.error as RpcError)) {
            return adminClient.rpc("get_dashboard_metrics", {
              p_salon_id: salonId,
            });
          }

          return result;
        })
      );

      const allResults = results.map((r) => r.data as RawDashboardMetrics);

      const aggregated: RawDashboardMetrics = {
        total_sales: allResults.reduce((sum, r) => sum + (r?.total_sales ?? 0), 0),
        total_revenue_cents: allResults.reduce((sum, r) => sum + (r?.total_revenue_cents ?? 0), 0),
        total_services: allResults.reduce((sum, r) => sum + (r?.total_services ?? 0), 0),
        total_customers: allResults.reduce((sum, r) => sum + (r?.total_customers ?? 0), 0),
        revenue_by_payment_method_cents: {},
        today_appointments: {
          total: allResults.reduce((sum, r) => sum + (r?.today_appointments?.total ?? 0), 0),
          confirmed: allResults.reduce((sum, r) => sum + (r?.today_appointments?.confirmed ?? 0), 0),
          pending: allResults.reduce((sum, r) => sum + (r?.today_appointments?.pending ?? 0), 0),
          completed: allResults.reduce((sum, r) => sum + (r?.today_appointments?.completed ?? 0), 0),
        },
        top_services_cents: [],
        birthdays: allResults.flatMap((r) => r?.birthdays ?? []),
        revenue_this_month_cents: allResults.reduce((sum, r) => sum + (r?.revenue_this_month_cents ?? 0), 0),
        revenue_this_week_cents: allResults.reduce((sum, r) => sum + (r?.revenue_this_week_cents ?? 0), 0),
        revenue_today_cents: allResults.reduce((sum, r) => sum + (r?.revenue_today_cents ?? 0), 0),
      };

      for (const r of allResults) {
        if (r?.revenue_by_payment_method_cents) {
          for (const [method, cents] of Object.entries(r.revenue_by_payment_method_cents)) {
            aggregated.revenue_by_payment_method_cents[method] =
              (aggregated.revenue_by_payment_method_cents[method] ?? 0) + (cents as number);
          }
        }
      }

      const serviceMap = new Map<string, { id: string; name: string; count: number; revenue: number }>();
      for (const r of allResults) {
        for (const svc of r?.top_services_cents ?? []) {
          const existing = serviceMap.get(svc.id);
          if (existing) {
            existing.count += svc.count;
            existing.revenue += svc.revenue;
          } else {
            serviceMap.set(svc.id, { id: svc.id, name: svc.name, count: svc.count, revenue: svc.revenue });
          }
        }
      }
      aggregated.top_services_cents = Array.from(serviceMap.values())
        .sort((a, b) => b.count - a.count)
        .slice(0, 10);

      raw = aggregated;
    } else {
      const result = await adminClient.rpc("get_dashboard_metrics", {
        p_salon_id: profile.salon_id,
        p_birthday_period: getBirthdayPeriod(request),
      });

      raw = result.data;
      rpcError = result.error;

      if (rpcError && isMissingNewMetricsSignature(rpcError as RpcError)) {
        const fallback = await adminClient.rpc("get_dashboard_metrics", {
          p_salon_id: profile.salon_id,
        });

        raw = fallback.data;
        rpcError = fallback.error;
      }
    }

    if (rpcError) throw rpcError;

    const response = buildDashboardMetricsResponse(
      raw as RawDashboardMetrics,
      platformAdmin || profile.role === "admin"
    );

    return NextResponse.json(response);
  } catch {
    return NextResponse.json({ error: "internal_error" }, { status: 500 });
  }
}
