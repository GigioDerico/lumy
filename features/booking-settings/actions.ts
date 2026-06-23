"use server";

import { revalidatePath } from "next/cache";

import { createServerClient, createServiceRoleClient } from "@/lib/supabase/server";

import { bookingConfigSchema, type BookingConfigInput } from "./schemas";
import type { BookingConfig, DayConfig } from "./types";

type SaveResult = { success: true } | { success: false; error: string };

type AdminCtx =
  | { ok: false; error: string }
  | { ok: true; admin: ReturnType<typeof createServiceRoleClient>; salonId: string };

async function requireAdminSalon(): Promise<AdminCtx> {
  const supabase = await createServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Não autenticado" };

  const admin = createServiceRoleClient();
  const { data: profile } = await admin
    .from("profiles")
    .select("role, salon_id")
    .eq("user_id", user.id)
    .maybeSingle<{ role: string; salon_id: string }>();

  if (!profile || profile.role !== "admin") return { ok: false, error: "Sem permissão" };
  return { ok: true, admin, salonId: profile.salon_id };
}

function hhmm(value: string | null): string | null {
  return value ? value.slice(0, 5) : null;
}

function defaultDay(weekday: number): DayConfig {
  const open = weekday >= 1 && weekday <= 6;
  return {
    weekday,
    is_open: open,
    block1_start: open ? "09:00" : null,
    block1_end: open ? "18:00" : null,
    block2_start: null,
    block2_end: null,
  };
}

type BusinessHoursRow = {
  weekday: number;
  is_open: boolean;
  block1_start: string | null;
  block1_end: string | null;
  block2_start: string | null;
  block2_end: string | null;
};

export async function getBookingConfig(): Promise<BookingConfig> {
  const ctx = await requireAdminSalon();
  if (!ctx.ok) {
    return { days: Array.from({ length: 7 }, (_, i) => defaultDay(i)), max_advance_days: 60 };
  }
  const { admin, salonId } = ctx;

  const { data: rows } = await admin
    .from("salon_business_hours")
    .select("weekday, is_open, block1_start, block1_end, block2_start, block2_end")
    .eq("salon_id", salonId)
    .returns<BusinessHoursRow[]>();

  const byWeekday = new Map<number, BusinessHoursRow>();
  for (const r of rows ?? []) byWeekday.set(r.weekday, r);

  const days: DayConfig[] = Array.from({ length: 7 }, (_, wd) => {
    const r = byWeekday.get(wd);
    if (!r) return defaultDay(wd);
    return {
      weekday: wd,
      is_open: r.is_open,
      block1_start: hhmm(r.block1_start),
      block1_end: hhmm(r.block1_end),
      block2_start: hhmm(r.block2_start),
      block2_end: hhmm(r.block2_end),
    };
  });

  const { data: settings } = await admin
    .from("salon_booking_settings")
    .select("max_advance_days")
    .eq("salon_id", salonId)
    .maybeSingle<{ max_advance_days: number }>();

  return { days, max_advance_days: settings?.max_advance_days ?? 60 };
}

export async function saveBookingConfig(input: BookingConfigInput): Promise<SaveResult> {
  const parsed = bookingConfigSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? "Dados inválidos" };
  }
  const ctx = await requireAdminSalon();
  if (!ctx.ok) return { success: false, error: ctx.error };
  const { admin, salonId } = ctx;

  const rows = parsed.data.days.map((d) => ({
    salon_id: salonId,
    weekday: d.weekday,
    is_open: d.is_open,
    block1_start: d.is_open ? d.block1_start : null,
    block1_end: d.is_open ? d.block1_end : null,
    block2_start: d.is_open ? d.block2_start : null,
    block2_end: d.is_open ? d.block2_end : null,
  }));

  const { error: hoursError } = await admin
    .from("salon_business_hours")
    .upsert(rows, { onConflict: "salon_id,weekday" });
  if (hoursError) {
    console.error("save business hours error", hoursError);
    return { success: false, error: "Erro ao salvar horários" };
  }

  const { error: settingsError } = await admin
    .from("salon_booking_settings")
    .upsert(
      { salon_id: salonId, max_advance_days: parsed.data.max_advance_days },
      { onConflict: "salon_id" }
    );
  if (settingsError) {
    console.error("save booking settings error", settingsError);
    return { success: false, error: "Erro ao salvar configurações" };
  }

  revalidatePath("/agendamento");
  return { success: true };
}
