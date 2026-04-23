import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { createServerClient, createServiceRoleClient } from "@/lib/supabase/server";
import type { AvailabilitySlot } from "@/features/appointments/types";

const ALLOWED_ROLES = ["admin", "receptionist", "professional"] as const;

const QuerySchema = z.object({
  employee_id: z.coerce.number().int().min(1, "employee_id é obrigatório"),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "date deve estar no formato YYYY-MM-DD"),
  service_id: z.string().uuid("service_id inválido").optional(),
  duration_minutes: z.coerce
    .number()
    .int()
    .min(1, "duration_minutes deve ser maior que zero")
    .default(45),
});

type ProfileRow = { role: string; salon_id: string };
type EmployeeRow = { id: string; name: string };
type ServiceRow = { duration_minutes: number };
type BusySlot = { start_time: string; end_time: string };

function buildDayBounds(date: string): { dayStart: Date; dayEnd: Date } {
  return {
    dayStart: new Date(`${date}T09:00:00-03:00`),
    dayEnd: new Date(`${date}T18:00:00-03:00`),
  };
}

function hasOverlap(slotStart: Date, slotEnd: Date, busy: BusySlot[]): boolean {
  return busy.some(
    (b) => slotStart < new Date(b.end_time) && slotEnd > new Date(b.start_time)
  );
}

function generateSlots(
  dayStart: Date,
  dayEnd: Date,
  durationMs: number,
  busy: BusySlot[]
): AvailabilitySlot[] {
  const STEP_MS = 15 * 60 * 1000;
  const slots: AvailabilitySlot[] = [];
  let current = dayStart.getTime();

  while (current < dayEnd.getTime()) {
    const slotStart = new Date(current);
    const slotEnd = new Date(current + durationMs);
    if (slotEnd <= dayEnd && !hasOverlap(slotStart, slotEnd, busy)) {
      slots.push({
        start_time: slotStart.toISOString(),
        end_time: slotEnd.toISOString(),
        duration_minutes: durationMs / 60_000,
      });
    }
    current += STEP_MS;
  }
  return slots;
}

export async function GET(request: NextRequest) {
  // 1. Auth
  const supabase = await createServerClient();
  const {
    data: { user },
    error: sessionError,
  } = await supabase.auth.getUser();
  if (sessionError || !user) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  // 2. Parse query params
  const sp = request.nextUrl.searchParams;
  const parsed = QuerySchema.safeParse({
    employee_id: sp.get("employee_id") ?? undefined,
    date: sp.get("date") ?? undefined,
    service_id: sp.get("service_id") ?? undefined,
    duration_minutes: sp.get("duration_minutes") ?? undefined,
  });
  if (!parsed.success) {
    return NextResponse.json(
      { error: "validation_error", details: parsed.error.issues[0]?.message },
      { status: 400 }
    );
  }
  const params = parsed.data;

  // 3. Profile
  const adminClient = createServiceRoleClient();
  const { data: profile } = await adminClient
    .from("profiles")
    .select("role, salon_id")
    .eq("user_id", user.id)
    .maybeSingle<ProfileRow>();
  if (!profile) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  if (!(ALLOWED_ROLES as readonly string[]).includes(profile.role)) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  try {
    // 4. Fetch employee by public_id within salon
    const { data: employee } = await adminClient
      .from("employees")
      .select("id, name")
      .eq("public_id", params.employee_id)
      .eq("salon_id", profile.salon_id)
      .is("deleted_at", null)
      .maybeSingle<EmployeeRow>();
    if (!employee) {
      return NextResponse.json({ error: "not_found" }, { status: 404 });
    }

    // 5. Determine slot duration
    let durationMinutes = params.duration_minutes;
    if (params.service_id) {
      const { data: service } = await adminClient
        .from("services")
        .select("duration_minutes")
        .eq("id", params.service_id)
        .eq("salon_id", profile.salon_id)
        .is("deleted_at", null)
        .maybeSingle<ServiceRow>();
      if (!service) {
        return NextResponse.json({ error: "service_not_found" }, { status: 404 });
      }
      durationMinutes = service.duration_minutes;
    }

    // 6. Day bounds (09:00–18:00 America/Sao_Paulo)
    const { dayStart, dayEnd } = buildDayBounds(params.date);

    // 7. Fetch blocking appointments
    const { data: busyData, error: busyError } = await adminClient
      .from("appointments")
      .select("start_time, end_time")
      .eq("employee_id", employee.id)
      .eq("salon_id", profile.salon_id)
      .is("deleted_at", null)
      .neq("status", "Cancelado")
      .gte("start_time", dayStart.toISOString())
      .lt("start_time", dayEnd.toISOString())
      .order("start_time", { ascending: true });
    if (busyError) throw busyError;

    // 8. Generate available slots
    const durationMs = durationMinutes * 60_000;
    const available_slots = generateSlots(dayStart, dayEnd, durationMs, busyData ?? []);

    // 9. Return response
    return NextResponse.json({
      employee_id: params.employee_id,
      employee_name: employee.name,
      date: params.date,
      available_slots,
      total_available: available_slots.length,
    });
  } catch {
    return NextResponse.json({ error: "internal_error" }, { status: 500 });
  }
}
