import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { createServerClient, createServiceRoleClient } from "@/lib/supabase/server";

const QuerySchema = z.object({
  period: z.enum(["week", "month"]).default("week"),
});

type ProfileRow = {
  salon_id: string;
  is_active: boolean;
};

type EmployeeRow = {
  id: string;
};

type CommissionRow = {
  amount: number;
  created_at: string;
  cashier_ticket_items: {
    services: { name: string } | null;
  } | null;
};

function getPeriodRange(period: "week" | "month"): { from: Date; to: Date } {
  const spNow = new Date(
    new Date().toLocaleString("en-US", {
      timeZone: "America/Sao_Paulo",
    })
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

export async function GET(request: NextRequest) {
  const parsed = QuerySchema.safeParse(
    Object.fromEntries(request.nextUrl.searchParams.entries())
  );
  if (!parsed.success) {
    return NextResponse.json({ error: "validation_error" }, { status: 400 });
  }

  const supabase = await createServerClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const admin = createServiceRoleClient();
  const [{ data: profile }, { data: employee }] = await Promise.all([
    admin
      .from("profiles")
      .select("salon_id, is_active")
      .eq("user_id", user.id)
      .maybeSingle<ProfileRow>(),
    admin
      .from("employees")
      .select("id")
      .eq("user_id", user.id)
      .is("deleted_at", null)
      .maybeSingle<EmployeeRow>(),
  ]);

  if (!profile || !profile.is_active || !employee) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const { from, to } = getPeriodRange(parsed.data.period);
  const { data, error } = await admin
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
    .eq("salon_id", profile.salon_id)
    .eq("employee_id", employee.id)
    .gt("amount", 0)
    .gte("created_at", from.toISOString())
    .lt("created_at", to.toISOString())
    .order("created_at", { ascending: true })
    .returns<CommissionRow[]>();

  if (error) {
    console.error("[api/mobile/ganhos]", error);
    return NextResponse.json({ error: "internal_error" }, { status: 500 });
  }

  const rows = data ?? [];
  const total = rows.reduce((sum, row) => sum + row.amount, 0);
  const attendances = rows.length;
  const ticketMedio = attendances > 0 ? Math.round(total / attendances) : 0;

  const byDayMap = new Map<string, { attendances: number; total: number }>();
  const serviceCount = new Map<string, number>();

  for (const row of rows) {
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

  return NextResponse.json({
    period: parsed.data.period,
    range: {
      from: from.toISOString(),
      to: to.toISOString(),
    },
    total,
    attendances,
    ticketMedio,
    topServico,
    byDay: Array.from(byDayMap.entries())
      .map(([date, values]) => ({
        date,
        attendances: values.attendances,
        total: values.total,
      }))
      .sort((a, b) => a.date.localeCompare(b.date)),
  });
}
