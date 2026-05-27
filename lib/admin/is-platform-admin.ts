import { cache } from "react";
import { createServerClient } from "@/lib/supabase/server";

export const isPlatformAdmin = cache(async function isPlatformAdmin(): Promise<boolean> {
  const supabase = await createServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return false;
  }

  const { data } = await supabase
    .from("profiles")
    .select("is_platform_admin, is_active")
    .eq("user_id", user.id)
    .maybeSingle<{ is_platform_admin: boolean; is_active: boolean }>();

  return Boolean(data?.is_platform_admin && data?.is_active);
});
