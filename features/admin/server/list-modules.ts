import { createServerClient } from "@/lib/supabase/server";
import type { AdminModuleRow } from "../types";

export async function listModules(): Promise<AdminModuleRow[]> {
  const supabase = await createServerClient();
  const { data } = await supabase
    .from("modules")
    .select("key, label, description, is_core, sort_order")
    .order("sort_order", { ascending: true })
    .returns<AdminModuleRow[]>();
  return data ?? [];
}
