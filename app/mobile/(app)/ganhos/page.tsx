import { redirect } from "next/navigation";

import { MobileHeader } from "@/components/mobile/mobile-header";
import {
  buildEarningsSummary,
  getMobilePeriodRange,
  parseMobileGanhosQuery,
} from "@/features/mobile/server/earnings";
import { getRequiredMobileEmployeeSession } from "@/features/mobile/server/session";
import { createServiceRoleClient } from "@/lib/supabase/server";

import { GanhosBarChart } from "./_components/ganhos-bar-chart";
import { GanhosDetail } from "./_components/ganhos-detail";
import { PeriodFilter } from "./_components/period-filter";
import { RequestValeDialog } from "./_components/request-vale-dialog";

type SearchParams = {
  period?: string;
  start?: string;
  end?: string;
};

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
    commission_rate: number | string | null;
  } | null;
};

function formatCurrency(centavos: number) {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: 2,
  }).format(centavos / 100);
}

function buildSearchParams(input: SearchParams) {
  const params = new URLSearchParams();
  if (input.period) params.set("period", input.period);
  if (input.start) params.set("start", input.start);
  if (input.end) params.set("end", input.end);
  return params;
}

export default async function MobileGanhosPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const auth = await getRequiredMobileEmployeeSession();
  if (!auth.ok) {
    if (auth.status === 401) redirect("/mobile/login");

    return (
      <div>
        <MobileHeader title="Meus Ganhos" />
        <div className="px-4 pb-4">
          <div className="rounded-2xl border border-[#E7E1DC] bg-white p-6 text-center">
            <p className="text-sm text-[#1F2937]">Funcionária não vinculada ao usuário.</p>
          </div>
        </div>
      </div>
    );
  }

  const rawSearchParams = await searchParams;
  let query;
  try {
    query = parseMobileGanhosQuery(buildSearchParams(rawSearchParams));
  } catch {
    query = { period: "week" as const, start: null, end: null };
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
        services!service_id ( name, price, commission_rate )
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
    console.error("[mobile/ganhos] commissions", commissionsResult.error);
  }

  if (forecastResult.error) {
    console.error("[mobile/ganhos] forecast", forecastResult.error);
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
      const commissionRate = Number(service?.commission_rate ?? 0);

      return {
        estimatedAmount: Math.round((price * commissionRate) / 100),
        start_time: row.start_time,
        serviceName: service?.name ?? "Serviço",
      };
    }),
  });

  return (
    <div>
      <MobileHeader title="Meus Ganhos" />

      <div className="space-y-4 px-4 pb-4">
        <PeriodFilter period={query.period} start={query.start} end={query.end} />

        <section className="space-y-4 rounded-2xl border border-[#E7E1DC] bg-white p-5">
          <div className="text-center">
            <p className="text-xs text-[#667085]">Ganhos realizados</p>
            <p className="mt-1 break-words text-3xl font-bold text-[#6F2D5C]">
              {formatCurrency(summary.realizedTotal)}
            </p>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-2xl bg-[#F8F3F6] p-4">
              <p className="text-xs font-medium text-[#667085]">Previsão no período</p>
              <p className="mt-1 break-words text-xl font-bold text-[#1F2937]">
                {formatCurrency(summary.forecastTotal)}
              </p>
            </div>
            <div className="rounded-2xl bg-[#F8F3F6] p-4">
              <p className="text-xs font-medium text-[#667085]">Agenda futura</p>
              <p className="mt-1 break-words text-xl font-bold text-[#1F2937]">
                {formatCurrency(summary.estimatedFutureTotal)}
              </p>
            </div>
          </div>

          <RequestValeDialog />
        </section>

        <section className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          <div className="flex min-h-[72px] flex-col justify-center rounded-2xl border border-[#E7E1DC] bg-white px-4 py-3">
            <span className="text-sm font-bold text-[#1F2937]">{summary.attendances}</span>
            <span className="text-xs text-[#667085]">Atendimentos</span>
          </div>
          <div className="flex min-h-[72px] flex-col justify-center rounded-2xl border border-[#E7E1DC] bg-white px-4 py-3">
            <span className="break-words text-sm font-bold text-[#1F2937]">
              {formatCurrency(summary.ticketMedio)}
            </span>
            <span className="text-xs text-[#667085]">Ticket médio</span>
          </div>
          <div className="flex min-h-[72px] flex-col justify-center rounded-2xl border border-[#E7E1DC] bg-white px-4 py-3">
            <span className="truncate text-sm font-bold text-[#1F2937]">
              {summary.topServico?.name ?? "—"}
            </span>
            <span className="text-xs text-[#667085]">Mais frequente</span>
          </div>
        </section>

        <section className="rounded-2xl border border-[#E7E1DC] bg-white p-4">
          <p className="mb-3 text-sm font-semibold text-[#1F2937]">Evolução</p>
          <GanhosBarChart byDay={summary.byDay} period={query.period} />
        </section>

        <GanhosDetail byDay={summary.byDay} />
      </div>
    </div>
  );
}
