import { redirect } from "next/navigation";
import { Suspense } from "react";

import { MobileHeader } from "@/components/mobile/mobile-header";
import {
  buildEarningsSummary,
  getMobilePeriodRange,
  parseMobileGanhosQuery,
  type ServicoRealizado,
} from "@/features/mobile/server/earnings";
import { getRequiredMobileEmployeeSession } from "@/features/mobile/server/session";
import { createServiceRoleClient } from "@/lib/supabase/server";

import { GanhosBarChart } from "./_components/ganhos-bar-chart";
import { GanhosDetail } from "./_components/ganhos-detail";
import { PeriodFilter } from "./_components/period-filter";
import { RequestValeDialog } from "./_components/request-vale-dialog";
import { ServicosRealizados } from "./_components/servicos-realizados";

type SearchParams = {
  period?: string;
  start?: string;
  end?: string;
};

type CommissionRow = {
  amount: number;
  created_at: string;
  cashier_ticket_items: {
    price: number;
    services: { name: string | null } | null;
    executor: { name: string | null } | null;
    cashier_tickets: {
      public_id: number;
      customers: { name: string | null } | null;
      open_time: string;
    } | null;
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
          <div className="rounded-2xl border border-border bg-card p-6 text-center">
            <p className="text-sm text-foreground">Colaboradora não vinculada ao usuário.</p>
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
  const { data: salonSettings, error: salonSettingsError } = await admin
    .from("salons")
    .select("professional_service_prices_visible")
    .eq("id", auth.session.salonId)
    .single<{ professional_service_prices_visible: boolean }>();

  // Fail closed: never expose service prices when the preference cannot be read.
  if (salonSettingsError) console.error("[mobile/ganhos] salon settings", salonSettingsError);
  const showServicePrices = salonSettings?.professional_service_prices_visible === true;
  const [commissionsResult, forecastResult] = await Promise.all([
    admin
      .from("employee_commissions")
      .select(
        `
        amount,
        created_at,
        cashier_ticket_items!cashier_ticket_item_id (
          price,
          services!service_id ( name ),
          executor:employees!cashier_ticket_items_executor_employee_id_fkey ( name ),
          cashier_tickets!cashier_ticket_id (
            public_id,
            open_time,
            customers!customer_id ( name )
          )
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
      const commissionRate = Number(service?.commission_plus ?? 0);

      return {
        estimatedAmount: Math.round((price * commissionRate) / 100),
        start_time: row.start_time,
        serviceName: service?.name ?? "Serviço",
      };
    }),
  });

  const servicosRealizados: ServicoRealizado[] = (commissionsResult.data ?? []).map((row) => {
    const item = row.cashier_ticket_items;
    const ticket = item?.cashier_tickets;
    const createdAt = new Date(row.created_at);
    const dateStr = createdAt.toLocaleDateString("sv", { timeZone: "America/Sao_Paulo" });
    const timeStr = createdAt.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" });

    return {
      serviceName: item?.services?.name ?? "Serviço",
      price: showServicePrices ? Number(item?.price ?? 0) : null,
      commission: Number(row.amount),
      professionalName: item?.executor?.name ?? null,
      clientName: ticket?.customers?.name ?? null,
      cmdNumber: ticket ? `CMD-${String(ticket.public_id).padStart(4, "0")}` : "—",
      date: dateStr,
      time: timeStr,
    };
  });

  return (
    <div>
      <MobileHeader title="Meus Ganhos" />

      <div className="space-y-4 px-4 pb-4">
        <Suspense fallback={null}>
          <PeriodFilter period={query.period} start={query.start} end={query.end} />
        </Suspense>

        <section className="space-y-4 rounded-2xl border border-border bg-card p-5">
          <div className="text-center">
            <p className="text-xs text-muted-foreground">Ganhos realizados</p>
            <p className="mt-1 break-words text-3xl font-bold text-primary">
              {formatCurrency(summary.realizedTotal)}
            </p>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-2xl bg-highlight p-4">
              <p className="text-xs font-medium text-muted-foreground">Previsão no período</p>
              <p className="mt-1 break-words text-xl font-bold text-foreground">
                {formatCurrency(summary.forecastTotal)}
              </p>
            </div>
            <div className="rounded-2xl bg-highlight p-4">
              <p className="text-xs font-medium text-muted-foreground">Agenda futura</p>
              <p className="mt-1 break-words text-xl font-bold text-foreground">
                {formatCurrency(summary.estimatedFutureTotal)}
              </p>
            </div>
          </div>
        </section>

        <RequestValeDialog />

        <section className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          <div className="flex min-h-[72px] flex-col justify-center rounded-2xl border border-border bg-card px-4 py-3">
            <span className="text-sm font-bold text-foreground">{summary.attendances}</span>
            <span className="text-xs text-muted-foreground">Atendimentos</span>
          </div>
          <div className="flex min-h-[72px] flex-col justify-center rounded-2xl border border-border bg-card px-4 py-3">
            <span className="break-words text-sm font-bold text-foreground">
              {formatCurrency(summary.ticketMedio)}
            </span>
            <span className="text-xs text-muted-foreground">Ticket médio</span>
          </div>
          <div className="flex min-h-[72px] flex-col justify-center rounded-2xl border border-border bg-card px-4 py-3">
            <span className="truncate text-sm font-bold text-foreground">
              {summary.topServico?.name ?? "—"}
            </span>
            <span className="text-xs text-muted-foreground">Mais frequente</span>
          </div>
        </section>

        <section className="rounded-2xl border border-border bg-card p-4">
          <p className="mb-3 text-sm font-semibold text-foreground">Evolução</p>
          <GanhosBarChart byDay={summary.byDay} period={query.period} />
        </section>

        <ServicosRealizados servicos={servicosRealizados} showServicePrices={showServicePrices} />

        <GanhosDetail byDay={summary.byDay} />
      </div>
    </div>
  );
}
