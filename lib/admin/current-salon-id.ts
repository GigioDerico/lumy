import { createServerClient } from "@/lib/supabase/server";

export async function getCurrentSalonId(): Promise<string | null> {
  const supabase = await createServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  const { data } = await supabase
    .from("profiles")
    .select("salon_id")
    .eq("user_id", user.id)
    .maybeSingle<{ salon_id: string }>();
  return data?.salon_id ?? null;
}
