import { redirect } from "next/navigation";

import { MobileHeader } from "@/components/mobile/mobile-header";
import { getMobileSession } from "@/lib/mobile/auth";
import { createServiceRoleClient } from "@/lib/supabase/server";

import { AgendaItemCard } from "./_components/agenda-item-card";
import { AgendaNav } from "./_components/agenda-nav";

type AppointmentRow = {
  id: string;
  status: string;
  start_time: string;
  end_time: string;
  customers: { id: string; name: string; phone: string | null } | null;
  services: { public_id: number; name: string; duration_minutes: number } | null;
  employees: { id: string; name: string; public_id: number } | null;
};

type ProfileEmployee = {
  id: string;
};

type TicketStatusRow = {
  appointment_id: string | null;
  status: string;
};

function getTodaySp() {
  return new Date().toLocaleDateString("sv", {
    timeZone: "America/Sao_Paulo",
  });
}

function getBoundsForDate(date: string) {
  const start = new Date(`${date}T00:00:00-03:00`);
  const end = new Date(start.getTime() + 24 * 60 * 60 * 1000);
  return { gte: start.toISOString(), lt: end.toISOString() };
}

export default async function MobileAgendaPage({
  searchParams,
}: {
  searchParams: Promise<{ date?: string }>;
}) {
  const session = await getMobileSession();
  if (!session) redirect("/mobile/login");

  const { date: rawDate } = await searchParams;
  const date =
    rawDate && /^\d{4}-\d{2}-\d{2}$/.test(rawDate)
      ? rawDate
      : getTodaySp();
  const { gte, lt } = getBoundsForDate(date);

  const admin = createServiceRoleClient();

  const { data: employee } = await admin
    .from("employees")
    .select("id")
    .eq("user_id", session.userId)
    .eq("salon_id", session.salonId)
    .is("deleted_at", null)
    .maybeSingle<ProfileEmployee>();

  let query = admin
    .from("appointments")
    .select(
      `
      id,
      status,
      start_time,
      end_time,
      customers ( id, name, phone ),
      services ( public_id, name, duration_minutes ),
      employees ( id, name, public_id )
    `
    )
    .eq("salon_id", session.salonId)
    .is("deleted_at", null)
    .gte("start_time", gte)
    .lt("start_time", lt)
    .order("start_time", { ascending: true });

  if (session.role === "professional" && employee) {
    query = query.eq("employee_id", employee.id);
  }

  const { data: appointments, error } = await query.returns<AppointmentRow[]>();
  if (error) {
    console.error("[mobile/agenda]", error);
  }

  const appointmentIds = (appointments ?? []).map((item) => item.id);
  const ticketStatus = new Map<string, string>();

  if (appointmentIds.length > 0) {
    const { data: tickets } = await admin
      .from("cashier_tickets")
      .select("appointment_id, status")
      .eq("salon_id", session.salonId)
      .in("appointment_id", appointmentIds)
      .is("deleted_at", null)
      .returns<TicketStatusRow[]>();

    for (const ticket of tickets ?? []) {
      if (ticket.appointment_id) {
        ticketStatus.set(ticket.appointment_id, ticket.status);
      }
    }
  }

  const items = (appointments ?? []).map((item) => ({
    id: item.id,
    status: item.status,
    startTime: item.start_time,
    endTime: item.end_time,
    customerName: item.customers?.name ?? "Cliente não informado",
    customerPhone: item.customers?.phone ?? null,
    serviceName: item.services?.name ?? "Serviço",
    durationMinutes: item.services?.duration_minutes ?? 0,
    professionalName: item.employees?.name ?? "Profissional",
    comandaStatus: ticketStatus.get(item.id) ?? null,
  }));

  return (
    <div>
      <MobileHeader title="Agenda" />

      <div className="space-y-4 px-4 pb-4">
        <AgendaNav date={date} />

        <p className="text-xs text-muted-foreground">{items.length} atendimento(s)</p>

        {items.length === 0 ? (
          <div className="rounded-2xl border border-border bg-card p-6 text-center">
            <p className="text-sm font-medium text-foreground">Sem atendimentos no dia.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {items.map((item) => (
              <AgendaItemCard key={item.id} item={item} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
