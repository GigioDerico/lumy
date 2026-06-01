import { cache } from "react";

import { createServerClient } from "./server";

export type ViewerRole = "admin" | "professional" | "receptionist";

export interface ViewerContext {
  userId: string;
  name: string | null;
  role: ViewerRole | null;
  salonId: string | null;
  isPlatformAdmin: boolean;
  isActive: boolean;
}

type ProfileRow = {
  name: string | null;
  role: ViewerRole | null;
  salon_id: string | null;
  is_platform_admin: boolean | null;
  is_active: boolean | null;
};

/**
 * Single source of truth for the authenticated viewer.
 *
 * Wrapped in React `cache()` so a single request render performs at most ONE
 * `auth.getUser()` (a Supabase Auth network roundtrip) and ONE `profiles` query,
 * no matter how many helpers/components ask for viewer data. All other viewer
 * helpers derive from this — do not call `auth.getUser()` + `profiles` directly.
 *
 * Returns `null` when there is no authenticated user.
 */
export const getViewerContext = cache(async function getViewerContext(): Promise<ViewerContext | null> {
  const supabase = await createServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return null;
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("name, role, salon_id, is_platform_admin, is_active")
    .eq("user_id", user.id)
    .maybeSingle<ProfileRow>();

  return {
    userId: user.id,
    name: profile?.name ?? null,
    role: profile?.role ?? null,
    salonId: profile?.salon_id ?? null,
    isPlatformAdmin: Boolean(profile?.is_platform_admin),
    isActive: Boolean(profile?.is_active),
  };
});
