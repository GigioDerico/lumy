export type AdminSalonRow = {
  id: string;
  name: string;
  created_at: string;
  user_count: number;
  modules_enabled: number;
  modules_total: number;
  plan_name: string | null;
  status: "pending" | "active";
};

export type AdminModuleRow = {
  key: string;
  label: string;
  description: string | null;
  is_core: boolean;
  sort_order: number;
};

export type AdminSalonModuleRow = {
  module_key: string;
  enabled: boolean;
  updated_at: string;
};

export type AdminPlanRow = {
  id: string;
  name: string;
  sort_order: number;
  module_keys: string[];
  salon_count: number;
};

export type AdminActionResult<E extends string = string> =
  | { success: true }
  | { success: false; error: E };
