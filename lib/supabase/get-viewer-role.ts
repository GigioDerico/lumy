import { createServerClient } from "./server";

export type ViewerRole = "admin" | "professional" | "receptionist" | null;

type ProfileRow = {
  role: "admin" | "professional" | "receptionist";
  is_active: boolean;
};

export async function getViewerRole(): Promise<ViewerRole> {
  const supabase = await createServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return null;
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role, is_active")
    .eq("user_id", user.id)
    .maybeSingle<ProfileRow>();

  if (!profile?.is_active) {
    return null;
  }

  return profile.role;
}
