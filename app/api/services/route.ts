import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import type { ServiceItem, ServicesResponse } from "@/features/services/types";
import { createServerClient, createServiceRoleClient } from "@/lib/supabase/server";

const QuerySchema = z.object({
  category_id: z.coerce.number().int().min(1).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().default(""),
});

type ProfileRow = {
  salon_id: string;
  is_active: boolean;
};

type RawServiceRow = {
  id: number;
  name: string;
  description: string | null;
  price: number;
  duration_minutes: number;
  commission_rate: number;
  category: {
    id: number;
    name: string;
  } | null;
  active: boolean;
  created_at: string;
};

type RpcResult = {
  services: RawServiceRow[];
  total_count: number;
};

export async function GET(request: NextRequest) {
  const supabase = await createServerClient();
  const {
    data: { user },
    error: sessionError,
  } = await supabase.auth.getUser();

  if (sessionError || !user) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const parsed = QuerySchema.safeParse(
    Object.fromEntries(request.nextUrl.searchParams.entries())
  );

  if (!parsed.success) {
    return NextResponse.json(
      { error: "validation_error", details: parsed.error.issues[0]?.message },
      { status: 400 }
    );
  }

  const { category_id, page, limit, search } = parsed.data;
  const adminClient = createServiceRoleClient();

  const { data: profile, error: profileError } = await adminClient
    .from("profiles")
    .select("salon_id, is_active")
    .eq("user_id", user.id)
    .maybeSingle<ProfileRow>();

  if (profileError || !profile || !profile.is_active) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  try {
    const { data, error: rpcError } = await adminClient.rpc("get_services_list", {
      p_salon_id: profile.salon_id,
      p_category_id: category_id ?? null,
      p_search: search.trim(),
      p_limit: limit,
      p_offset: (page - 1) * limit,
    });

    if (rpcError) throw rpcError;

    const result = data as unknown as RpcResult;
    const total = Number(result.total_count);

    const services: ServiceItem[] = (result.services ?? []).map((row) => ({
      id: Number(row.id),
      name: row.name,
      description: row.description ?? null,
      price: Number(row.price),
      duration_minutes: Number(row.duration_minutes),
      commission_rate: Number(row.commission_rate),
      category: row.category
        ? {
            id: Number(row.category.id),
            name: row.category.name,
          }
        : null,
      active: Boolean(row.active),
      created_at: row.created_at,
    }));

    const response: ServicesResponse = {
      page,
      limit,
      total,
      pages: Math.ceil(total / limit),
      services,
    };

    return NextResponse.json(response);
  } catch {
    return NextResponse.json({ error: "internal_error" }, { status: 500 });
  }
}
