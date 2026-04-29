import Link from "next/link";
import { redirect } from "next/navigation";

import { MobileHeader } from "@/components/mobile/mobile-header";
import { getMobileSession } from "@/lib/mobile/auth";
import { createServiceRoleClient } from "@/lib/supabase/server";

import { GanhosBarChart } from "./_components/ganhos-bar-chart";
import { GanhosDetail } from "./_components/ganhos-detail";

type Period = "week" | "month";

type CommissionRow = {
  amount: number;
  created_at: string;
  cashier_ticket_items: {
    services: { name: string } | null;
  } | null;
};

type EmployeeRow = { id: string };

type ByDay = { date: string; attendances: number; total: number };

function getPeriodRange(period: Period): { from: Date; to: Date } {
  const spNow = new Date(
    new Date().toLocaleString("en-US", { timeZone: "America/Sao_Paulo" })
  );

  if (period === "week") {
    const day = spNow.getDay();
    const mondayOffset = day === 0 ? -6 : 1 - day;
    const from = new Date(spNow);
    from.setDate(spNow.getDate() + mondayOffset);
    from.setHours(0, 0, 0, 0);
    const to = new Date(from);
    to.setDate(from.getDate() + 7);
    return { from, to };
  }

  const from = new Date(spNow.getFullYear(), spNow.getMonth(), 1, 0, 0, 0, 0);
  const to = new Date(spNow.getFullYear(), spNow.getMonth() + 1, 1, 0, 0, 0, 0);
  return { from, to };
}

function formatCurrency(centavos: number) {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: 2,
  }).format(centavos / 100);
}

export default async function MobileGanhosPage({
  searchParams,
}: {
  searchParams: Promise<{ period?: string }>;
}) {
  const session = await getMobileSession();
  if (!session) redirect("/mobile/login");

  const { period: rawPeriod } = await searchParams;
  const period: Period = rawPeriod === "month" ? "month" : "week";

  const admin = createServiceRoleClient();
  const { data: employee } = await admin
    .from("employees")
    .select("id")
    .eq("user_id", session.userId)
    .is("deleted_at", null)
    .maybeSingle<EmployeeRow>();

  if (!employee) {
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

  const { from, to } = getPeriodRange(period);
  const { data: rows, error } = await admin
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
    .eq("salon_id", session.salonId)
    .eq("employee_id", employee.id)
    .gt("amount", 0)
    .gte("created_at", from.toISOString())
    .lt("created_at", to.toISOString())
    .order("created_at", { ascending: true })
    .returns<CommissionRow[]>();

  if (error) {
    console.error("[mobile/ganhos]", error);
  }

  const commissions = rows ?? [];
  const total = commissions.reduce((sum, row) => sum + row.amount, 0);
  const attendances = commissions.length;
  const ticketMedio = attendances > 0 ? Math.round(total / attendances) : 0;

  const byDayMap = new Map<string, { attendances: number; total: number }>();
  const serviceCount = new Map<string, number>();

  for (const row of commissions) {
    const day = new Date(row.created_at).toLocaleDateString("sv", {
      timeZone: "America/Sao_Paulo",
    });
    const current = byDayMap.get(day) ?? { attendances: 0, total: 0 };
    byDayMap.set(day, {
      attendances: current.attendances + 1,
      total: current.total + row.amount,
    });

    const serviceName = row.cashier_ticket_items?.services?.name ?? "Outros";
    serviceCount.set(serviceName, (serviceCount.get(serviceName) ?? 0) + 1);
  }

  let topServico: { name: string; count: number } | null = null;
  for (const [name, count] of serviceCount.entries()) {
    if (!topServico || count > topServico.count) {
      topServico = { name, count };
    }
  }

  const byDay: ByDay[] = Array.from(byDayMap.entries())
    .map(([date, values]) => ({
      date,
      attendances: values.attendances,
      total: values.total,
    }))
    .sort((a, b) => a.date.localeCompare(b.date));

  return (
    <div>
      <MobileHeader title="Meus Ganhos" />

      <div className="space-y-4 px-4 pb-4">
        <div className="flex rounded-xl border border-[#E7E1DC] bg-white p-1">
          <Link
            href="/mobile/ganhos?period=week"
            className={`min-h-11 flex flex-1 items-center justify-center rounded-lg px-3 text-sm font-medium ${
              period === "week" ? "bg-[#6F2D5C] text-white" : "text-[#667085]"
            }`}
          >
            Semana
          </Link>
          <Link
            href="/mobile/ganhos?period=month"
            className={`min-h-11 flex flex-1 items-center justify-center rounded-lg px-3 text-sm font-medium ${
              period === "month" ? "bg-[#6F2D5C] text-white" : "text-[#667085]"
            }`}
          >
            Mês
          </Link>
        </div>

        <section className="rounded-2xl border border-[#E7E1DC] bg-white p-5 text-center">
          <p className="text-xs text-[#667085]">Total do período</p>
          <p className="mt-1 text-3xl font-bold text-[#6F2D5C]">{formatCurrency(total)}</p>
        </section>

        <section className="grid grid-cols-3 gap-2">
          <div className="flex min-h-[72px] flex-col items-center justify-center rounded-2xl border border-[#E7E1DC] bg-white px-2 py-3">
            <span className="text-sm font-bold text-[#1F2937]">{attendances}</span>
            <span className="text-center text-[9px] text-[#667085]">Atendimentos</span>
          </div>
          <div className="flex min-h-[72px] flex-col items-center justify-center rounded-2xl border border-[#E7E1DC] bg-white px-2 py-3">
            <span className="text-sm font-bold text-[#1F2937]">{formatCurrency(ticketMedio)}</span>
            <span className="text-center text-[9px] text-[#667085]">Ticket médio</span>
          </div>
          <div className="flex min-h-[72px] flex-col items-center justify-center rounded-2xl border border-[#E7E1DC] bg-white px-2 py-3">
            <span className="max-w-full truncate text-sm font-bold text-[#1F2937]">
              {topServico?.name ?? "—"}
            </span>
            <span className="text-center text-[9px] text-[#667085]">Mais frequente</span>
          </div>
        </section>

        <section className="rounded-2xl border border-[#E7E1DC] bg-white p-4">
          <p className="mb-3 text-sm font-semibold text-[#1F2937]">Evolução</p>
          <GanhosBarChart byDay={byDay} period={period} />
        </section>

        <GanhosDetail byDay={byDay} />
      </div>
    </div>
  );
}
