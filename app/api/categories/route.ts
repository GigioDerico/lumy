import { NextResponse } from "next/server";

import type { Category } from "@/features/services/types";
import { createServiceRoleClient } from "@/lib/supabase/server";

export async function GET() {
  const adminClient = createServiceRoleClient();

  const { data, error } = await adminClient.rpc("get_categories");

  if (error) {
    return NextResponse.json({ error: "internal_error" }, { status: 500 });
  }

  const categories = (data as unknown as Category[]) ?? [];

  return NextResponse.json({ categories });
}
