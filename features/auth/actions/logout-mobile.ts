"use server";

import { redirect } from "next/navigation";

import { createServerClient } from "@/lib/supabase/server";

export async function logoutMobile() {
  try {
    const supabase = await createServerClient();
    await supabase.auth.signOut();
  } catch (error) {
    console.error("Failed to logout (mobile)", error);
  }

  redirect("/mobile/login");
}
