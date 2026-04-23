import { createServerClient } from "./server";

export type ViewerRole = "admin" | "professional" | "receptionist" | null;

type ProfileRow = {
  role: "admin" | "professional" | "receptionist";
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
    .select("role")
    .eq("user_id", user.id)
    .maybeSingle<ProfileRow>();

  return profile?.role ?? null;
}
