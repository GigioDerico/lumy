import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { createServerClient, createServiceRoleClient } from "@/lib/supabase/server";

const ALLOWED_ROLES = ["admin", "receptionist"] as const;

const QuerySchema = z.object({
  customer_id: z.string().uuid("customer_id inválido"),
});

type ProfileRow = { role: string; salon_id: string };

export async function GET(request: NextRequest) {
  const supabase = await createServerClient();
  const {
    data: { user },
    error: sessionError,
  } = await supabase.auth.getUser();

  if (sessionError || !user) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const { searchParams } = request.nextUrl;
  const parsedQuery = QuerySchema.safeParse({
    customer_id: searchParams.get("customer_id"),
  });

  if (!parsedQuery.success) {
    return NextResponse.json(
      { error: "validation_error", details: parsedQuery.error.issues[0]?.message },
      { status: 400 }
    );
  }

  const adminClient = createServiceRoleClient();

  const { data: profile } = await adminClient
    .from("profiles")
    .select("role, salon_id")
    .eq("user_id", user.id)
    .maybeSingle<ProfileRow>();

  if (!profile) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  if (!(ALLOWED_ROLES as readonly string[]).includes(profile.role)) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  try {
    const { data: existingCommand } = await adminClient
      .from("cashier_tickets")
      .select("id, public_id, status, open_time")
      .eq("customer_id", parsedQuery.data.customer_id)
      .eq("salon_id", profile.salon_id)
      .is("deleted_at", null)
      .order("open_time", { ascending: false })
      .limit(1)
      .maybeSingle();

    const effectiveStatus = existingCommand?.status ?? "em_aberto";
    const isActive = existingCommand && effectiveStatus !== "finalizada" && effectiveStatus !== "cancelada";

    const response = {
      has_duplicate: isActive,
      existing_command: isActive
        ? {
            id: existingCommand.id,
            public_id: existingCommand.public_id,
            status: effectiveStatus,
            open_time: existingCommand.open_time,
          }
        : undefined,
    };

    return NextResponse.json(response);
  } catch {
    return NextResponse.json({ error: "internal_error" }, { status: 500 });
  }
}
