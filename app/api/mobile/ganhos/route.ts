import { type NextRequest, NextResponse } from "next/server";

import {
  buildEarningsSummary,
  getMobilePeriodRange,
  parseMobileGanhosQuery,
} from "@/features/mobile/server/earnings";
import { getRequiredMobileEmployeeSession } from "@/features/mobile/server/session";
import { createServiceRoleClient } from "@/lib/supabase/server";

type CommissionRow = {
  amount: number;
  created_at: string;
  cashier_ticket_items: {
    services: { name: string | null } | null;
  } | null;
};

type ForecastRow = {
  start_time: string;
  services: {
    name: string | null;
    price: number;
    commission_plus: number | string | null;
  } | null;
};

export async function GET(request: NextRequest) {
  const auth = await getRequiredMobileEmployeeSession();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  let query;
  try {
    query = parseMobileGanhosQuery(request.nextUrl.searchParams);
  } catch {
    return NextResponse.json({ error: "validation_error" }, { status: 400 });
  }

  const { from, to } = getMobilePeriodRange(query);
  const admin = createServiceRoleClient();

  const [commissionsResult, forecastResult] = await Promise.all([
    admin
      .from("employee_commissions")
      .select(
        `
        amount,
        created_at,
        cashier_ticket_items!cashier_ticket_item_id (
          services!service_id ( name )
        )
      `
      )
      .eq("salon_id", auth.session.salonId)
      .eq("employee_id", auth.session.employeeId)
      .gt("amount", 0)
      .gte("created_at", from.toISOString())
      .lt("created_at", to.toISOString())
      .order("created_at", { ascending: true })
      .returns<CommissionRow[]>(),
    admin
      .from("appointments")
      .select(
        `
        start_time,
        services!service_id ( name, price, commission_plus )
      `
      )
      .eq("salon_id", auth.session.salonId)
      .eq("employee_id", auth.session.employeeId)
      .eq("status", "Confirmado")
      .gte("start_time", new Date().toISOString())
      .gte("start_time", from.toISOString())
      .lt("start_time", to.toISOString())
      .order("start_time", { ascending: true })
      .returns<ForecastRow[]>(),
  ]);

  if (commissionsResult.error) {
    console.error("[api/mobile/ganhos] commissions", commissionsResult.error);
    return NextResponse.json({ error: "internal_error" }, { status: 500 });
  }

  if (forecastResult.error) {
    console.error("[api/mobile/ganhos] forecast", forecastResult.error);
    return NextResponse.json({ error: "internal_error" }, { status: 500 });
  }

  const summary = buildEarningsSummary({
    commissions: (commissionsResult.data ?? []).map((row) => ({
      amount: Number(row.amount),
      created_at: row.created_at,
      serviceName: row.cashier_ticket_items?.services?.name ?? "Outros",
    })),
    forecastItems: (forecastResult.data ?? []).map((row) => {
      const service = row.services;
      const price = Number(service?.price ?? 0);
      const commissionRate = Number(service?.commission_plus ?? 0);

      return {
        estimatedAmount: Math.round((price * commissionRate) / 100),
        start_time: row.start_time,
        serviceName: service?.name ?? "Serviço",
      };
    }),
  });

  return NextResponse.json({
    period: query.period,
    range: { from: from.toISOString(), to: to.toISOString() },
    total: summary.realizedTotal,
    realizedTotal: summary.realizedTotal,
    estimatedFutureTotal: summary.estimatedFutureTotal,
    forecastTotal: summary.forecastTotal,
    attendances: summary.attendances,
    ticketMedio: summary.ticketMedio,
    topServico: summary.topServico,
    byDay: summary.byDay,
  });
}
