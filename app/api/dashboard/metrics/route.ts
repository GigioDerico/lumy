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
      const result = await adminClient.rpc("get_platform_dashboard_metrics", {
        p_birthday_period: getBirthdayPeriod(request),
      });

      raw = result.data;
      rpcError = result.error;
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
