export type MobilePeriod = "today" | "week" | "month" | "custom";

export type ServicoRealizado = {
  serviceName: string;
  price: number | null;
  commission: number;
  professionalName: string | null;
  clientName: string | null;
  cmdNumber: string;
  date: string;
  time: string;
};

export type ParsedMobileGanhosQuery = {
  period: MobilePeriod;
  start: string | null;
  end: string | null;
};

export type CommissionInput = {
  amount: number;
  created_at: string;
  serviceName: string;
};

export type ForecastInput = {
  estimatedAmount: number;
  start_time: string;
  serviceName: string;
};

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function isValidSpDate(date: string) {
  if (!DATE_RE.test(date)) return false;
  return new Date(`${date}T00:00:00-03:00`).toLocaleDateString("sv", { timeZone: "America/Sao_Paulo" }) === date;
}

export function parseMobileGanhosQuery(params: URLSearchParams): ParsedMobileGanhosQuery {
  const rawPeriod = params.get("period") ?? "week";
  if (!["today", "week", "month", "custom"].includes(rawPeriod)) {
    throw new Error("invalid_period");
  }

  const period = rawPeriod as MobilePeriod;
  const start = params.get("start");
  const end = params.get("end");

  if (period !== "custom") return { period, start: null, end: null };
  if (!start || !end || !isValidSpDate(start) || !isValidSpDate(end) || start > end) {
    throw new Error("invalid_period");
  }

  return { period, start, end };
}

function getSpDate(now: Date) {
  return now.toLocaleDateString("sv", { timeZone: "America/Sao_Paulo" });
}

function fromSpDate(date: string) {
  return new Date(`${date}T00:00:00-03:00`);
}

export function getMobilePeriodRange(query: ParsedMobileGanhosQuery, now = new Date()) {
  if (query.period === "custom") {
    const from = fromSpDate(query.start!);
    const to = fromSpDate(query.end!);
    to.setUTCDate(to.getUTCDate() + 1);
    return { from, to };
  }

  const today = getSpDate(now);
  const from = fromSpDate(today);

  if (query.period === "today") {
    const to = new Date(from.getTime() + 24 * 60 * 60 * 1000);
    return { from, to };
  }

  const spNow = new Date(now.toLocaleString("en-US", { timeZone: "America/Sao_Paulo" }));

  if (query.period === "week") {
    const day = spNow.getDay();
    const mondayOffset = day === 0 ? -6 : 1 - day;
    const monday = new Date(spNow);
    monday.setDate(spNow.getDate() + mondayOffset);
    const weekStart = fromSpDate(monday.toLocaleDateString("sv"));
    const weekEnd = new Date(weekStart.getTime() + 7 * 24 * 60 * 60 * 1000);
    return { from: weekStart, to: weekEnd };
  }

  const monthStart = fromSpDate(`${spNow.getFullYear()}-${String(spNow.getMonth() + 1).padStart(2, "0")}-01`);
  const monthEnd = new Date(monthStart);
  monthEnd.setUTCMonth(monthEnd.getUTCMonth() + 1);
  return { from: monthStart, to: monthEnd };
}

export function buildEarningsSummary(input: { commissions: CommissionInput[]; forecastItems: ForecastInput[] }) {
  const realizedTotal = input.commissions.reduce((sum, row) => sum + row.amount, 0);
  const estimatedFutureTotal = input.forecastItems.reduce((sum, row) => sum + row.estimatedAmount, 0);
  const byDayMap = new Map<string, { attendances: number; total: number }>();
  const services = new Map<string, number>();

  for (const row of input.commissions) {
    const date = new Date(row.created_at).toLocaleDateString("sv", { timeZone: "America/Sao_Paulo" });
    const current = byDayMap.get(date) ?? { attendances: 0, total: 0 };
    byDayMap.set(date, { attendances: current.attendances + 1, total: current.total + row.amount });
    services.set(row.serviceName, (services.get(row.serviceName) ?? 0) + 1);
  }

  let topServico: { name: string; count: number } | null = null;
  for (const [name, count] of services) {
    if (!topServico || count > topServico.count) topServico = { name, count };
  }

  return {
    realizedTotal,
    estimatedFutureTotal,
    forecastTotal: realizedTotal + estimatedFutureTotal,
    attendances: input.commissions.length,
    ticketMedio: input.commissions.length > 0 ? Math.round(realizedTotal / input.commissions.length) : 0,
    topServico,
    byDay: Array.from(byDayMap.entries())
      .map(([date, values]) => ({ date, ...values }))
      .sort((a, b) => a.date.localeCompare(b.date)),
  };
}
