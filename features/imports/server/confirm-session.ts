import type { SupabaseClient } from "@supabase/supabase-js";

import type {
  ImportDuplicateStrategy,
  ImportEntityType,
  ImportSessionRow,
  NormalizedCategory,
  NormalizedCustomer,
  NormalizedPackage,
  NormalizedService,
} from "../types";
import { normalizeNameKey } from "./normalizers";

export function toCents(value: number): number {
  return Math.round(value * 100);
}

export function canConfirmSession(session: { status: string; error_count: number }): boolean {
  return session.status === "validated" && session.error_count === 0;
}

type ExistingMaps = {
  customersByEmail: Map<string, { id: string }>;
  customersByPhone: Map<string, { id: string }>;
  categoriesByName: Map<string, { id: number; name: string }>;
  servicesByName: Map<string, { id: string; name: string; price: number; duration_minutes: number }>;
  packagesByName: Map<string, { id: string; name: string }>;
};

async function loadExistingMaps(adminClient: SupabaseClient, salonId: string): Promise<ExistingMaps> {
  const [customers, categories, services, packagesResult] = await Promise.all([
    adminClient.from("customers").select("id, email, phone").eq("salon_id", salonId).is("deleted_at", null),
    adminClient.from("categories").select("id, name").eq("salon_id", salonId).is("deleted_at", null),
    adminClient.from("services").select("id, name, price, duration_minutes").eq("salon_id", salonId).is("deleted_at", null),
    adminClient.from("packages").select("id, name").eq("salon_id", salonId).is("deleted_at", null),
  ]);

  if (customers.error) throw customers.error;
  if (categories.error) throw categories.error;
  if (services.error) throw services.error;
  if (packagesResult.error) throw packagesResult.error;

  return {
    customersByEmail: new Map((customers.data ?? []).filter((row) => row.email).map((row) => [String(row.email).toLowerCase(), { id: row.id }])),
    customersByPhone: new Map((customers.data ?? []).filter((row) => row.phone).map((row) => [String(row.phone), { id: row.id }])),
    categoriesByName: new Map((categories.data ?? []).map((row) => [normalizeNameKey(row.name), { id: row.id, name: row.name }])),
    servicesByName: new Map((services.data ?? []).map((row) => [normalizeNameKey(row.name), { id: row.id, name: row.name, price: row.price, duration_minutes: row.duration_minutes }])),
    packagesByName: new Map((packagesResult.data ?? []).map((row) => [normalizeNameKey(row.name), { id: row.id, name: row.name }])),
  };
}

function duplicateAction(strategy: ImportDuplicateStrategy, exists: boolean): "create" | "update" | "ignore" {
  if (!exists) return "create";
  if (strategy === "update") return "update";
  return "ignore";
}

export async function confirmImportSession(input: {
  adminClient: SupabaseClient;
  sessionId: string;
  salonId: string;
}) {
  const { data: session, error: sessionError } = await input.adminClient
    .from("import_sessions")
    .select("id, salon_id, status, duplicate_strategy, error_count")
    .eq("id", input.sessionId)
    .eq("salon_id", input.salonId)
    .maybeSingle<{ id: string; salon_id: string; status: string; duplicate_strategy: ImportDuplicateStrategy; error_count: number }>();

  if (sessionError) throw sessionError;
  if (!session) return { error: "not_found" as const };
  if (session.status === "confirmed") return { error: "already_confirmed" as const };
  if (!canConfirmSession(session)) return { error: "not_confirmable" as const };

  const { data: rows, error: rowsError } = await input.adminClient
    .from("import_session_rows")
    .select("id, entity_type, sheet_name, row_number, status, payload, normalized_payload, messages")
    .eq("session_id", input.sessionId)
    .in("status", ["valid", "warning"])
    .order("row_number", { ascending: true });

  if (rowsError) throw rowsError;

  const maps = await loadExistingMaps(input.adminClient, input.salonId);
  let createdCount = 0;
  let updatedCount = 0;
  let ignoredCount = 0;

  const orderedTypes: ImportEntityType[] = ["customers", "categories", "services", "packages"];

  for (const entityType of orderedTypes) {
    for (const row of ((rows ?? []) as ImportSessionRow[]).filter((item) => item.entity_type === entityType)) {
      if (entityType === "customers") {
        const payload = row.normalized_payload as NormalizedCustomer;
        const existing = payload.email ? maps.customersByEmail.get(payload.email) : payload.phone ? maps.customersByPhone.get(payload.phone) : null;
        const action = duplicateAction(session.duplicate_strategy, Boolean(existing));
        if (action === "ignore") { ignoredCount += 1; continue; }
        if (action === "update" && existing) {
          const { error } = await input.adminClient.from("customers").update({ name: payload.name, phone: payload.phone, birth_day: payload.birth_day, birth_month: payload.birth_month, birth_year: payload.birth_year, preferences: { notes: payload.notes } }).eq("id", existing.id).eq("salon_id", input.salonId);
          if (error) throw error;
          updatedCount += 1;
          continue;
        }
        const { error } = await input.adminClient.from("customers").insert({ salon_id: input.salonId, name: payload.name, email: payload.email, phone: payload.phone, birth_day: payload.birth_day, birth_month: payload.birth_month, birth_year: payload.birth_year, preferences: { notes: payload.notes } });
        if (error) throw error;
        createdCount += 1;
        continue;
      }

      if (entityType === "categories") {
        const payload = row.normalized_payload as NormalizedCategory;
        const key = normalizeNameKey(payload.name);
        const existing = maps.categoriesByName.get(key);
        const action = duplicateAction(session.duplicate_strategy, Boolean(existing));
        if (action === "ignore") { ignoredCount += 1; continue; }
        if (action === "update" && existing) {
          const { error } = await input.adminClient.from("categories").update({ description: payload.description, color: payload.color, icon: payload.icon, active: payload.active }).eq("id", existing.id).eq("salon_id", input.salonId);
          if (error) throw error;
          updatedCount += 1;
          continue;
        }
        const { data, error } = await input.adminClient.from("categories").insert({ salon_id: input.salonId, name: payload.name, description: payload.description, color: payload.color, icon: payload.icon, active: payload.active }).select("id, name").single();
        if (error) throw error;
        maps.categoriesByName.set(key, { id: data.id, name: data.name });
        createdCount += 1;
        continue;
      }

      if (entityType === "services") {
        const payload = row.normalized_payload as NormalizedService;
        const key = normalizeNameKey(payload.name);
        const existing = maps.servicesByName.get(key);
        const category = payload.category_name ? maps.categoriesByName.get(normalizeNameKey(payload.category_name)) : null;
        const action = duplicateAction(session.duplicate_strategy, Boolean(existing));
        if (action === "ignore") { ignoredCount += 1; continue; }
        const servicePayload = { salon_id: input.salonId, name: payload.name, description: payload.description, price: toCents(payload.price), duration_minutes: payload.duration_minutes, commission_rate: payload.commission_rate, category_id: category?.id ?? null, active: payload.active };
        if (action === "update" && existing) {
          const { error } = await input.adminClient.from("services").update(servicePayload).eq("id", existing.id).eq("salon_id", input.salonId);
          if (error) throw error;
          maps.servicesByName.set(key, { ...existing, price: servicePayload.price, duration_minutes: payload.duration_minutes });
          updatedCount += 1;
          continue;
        }
        const { data, error } = await input.adminClient.from("services").insert(servicePayload).select("id, name, price, duration_minutes").single();
        if (error) throw error;
        maps.servicesByName.set(key, { id: data.id, name: data.name, price: data.price, duration_minutes: data.duration_minutes });
        createdCount += 1;
        continue;
      }

      const payload = row.normalized_payload as NormalizedPackage;
      const key = normalizeNameKey(payload.name);
      const existing = maps.packagesByName.get(key);
      const action = duplicateAction(session.duplicate_strategy, Boolean(existing));
      if (action === "ignore") { ignoredCount += 1; continue; }
      const services = payload.service_names.map((name) => maps.servicesByName.get(normalizeNameKey(name))).filter(Boolean) as { id: string; price: number; duration_minutes: number }[];
      const originalPrice = services.reduce((sum, service) => sum + Number(service.price), 0) || toCents(payload.price);
      const duration = payload.duration_minutes ?? services.reduce((sum, service) => sum + Number(service.duration_minutes), 0);
      const packagePayload = { salon_id: input.salonId, name: payload.name, description: payload.description, duration_minutes: duration, discount_percent: Math.round(payload.discount_percent), price: toCents(payload.price), original_price: originalPrice, active: payload.active };
      if (action === "update" && existing) {
        const { error } = await input.adminClient.from("packages").update(packagePayload).eq("id", existing.id).eq("salon_id", input.salonId);
        if (error) throw error;
        await input.adminClient.from("package_services").delete().eq("package_id", existing.id);
        const { error: linkError } = await input.adminClient.from("package_services").insert(services.map((service) => ({ package_id: existing.id, service_id: service.id })));
        if (linkError) throw linkError;
        updatedCount += 1;
        continue;
      }
      const { data, error } = await input.adminClient.from("packages").insert(packagePayload).select("id, name").single();
      if (error) throw error;
      const { error: linkError } = await input.adminClient.from("package_services").insert(services.map((service) => ({ package_id: data.id, service_id: service.id })));
      if (linkError) throw linkError;
      maps.packagesByName.set(key, { id: data.id, name: data.name });
      createdCount += 1;
    }
  }

  const { error: updateError } = await input.adminClient
    .from("import_sessions")
    .update({ status: "confirmed", created_count: createdCount, updated_count: updatedCount, ignored_count: ignoredCount, confirmed_at: new Date().toISOString() })
    .eq("id", input.sessionId)
    .eq("salon_id", input.salonId);

  if (updateError) throw updateError;
  return { createdCount, updatedCount, ignoredCount };
}
