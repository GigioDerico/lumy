import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import type {
  CreatedService,
  CreateServicePayload,
  ServiceItem,
  ServicesResponse,
} from "@/features/services/types";
import { createServerClient, createServiceRoleClient } from "@/lib/supabase/server";

const QuerySchema = z.object({
  category_id: z.coerce.number().int().min(1).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().default(""),
});

const hasAtMostTwoDecimals = (value: number) => {
  const scaled = value * 100;
  return Math.abs(scaled - Math.round(scaled)) < 1e-9;
};

const CreateServiceSchema = z.object({
  name: z.string().trim().min(1, "name obrigatório").max(255, "name muito longo"),
  description: z
    .string()
    .trim()
    .optional()
    .nullable()
    .transform((value) => (value === "" ? null : value)),
  price: z
    .number()
    .gt(0, "price deve ser maior que zero")
    .refine(hasAtMostTwoDecimals, "price deve ter no máximo 2 casas decimais"),
  promotional_price: z
    .number()
    .gt(0, "promotional_price deve ser maior que zero")
    .refine(hasAtMostTwoDecimals, "promotional_price deve ter no máximo 2 casas decimais")
    .optional()
    .nullable(),
  duration_minutes: z.number().int().gt(0, "duration_minutes deve ser maior que zero"),
  commission_plus: z
    .number()
    .min(0, "commission_plus deve ser no mínimo 0")
    .max(100, "commission_plus deve ser no máximo 100"),
  category_id: z.number().int().min(1).optional(),
  active: z.boolean().optional(),
});

type ProfileRow = {
  salon_id: string;
  is_active: boolean;
  role: string;
};

type RawServiceRow = {
  id: number;
  name: string;
  description: string | null;
  price: number;
  promotional_price: number | null;
  duration_minutes: number;
  commission_plus: number;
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

type CategoryLookupRow = {
  id: number;
};

type CreatedServiceRow = {
  public_id: number;
  name: string;
  description: string | null;
  price: number;
  promotional_price: number | null;
  duration_minutes: number;
  commission_plus: number;
  category_id: number | null;
  active: boolean;
  created_at: string;
};

export async function POST(request: NextRequest) {
  const supabase = await createServerClient();
  const {
    data: { user },
    error: sessionError,
  } = await supabase.auth.getUser();

  if (sessionError || !user) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const rawBody = (await request.json().catch(() => null)) as unknown;
  const parsed = CreateServiceSchema.safeParse(rawBody ?? {});
  if (!parsed.success) {
    return NextResponse.json(
      { error: "validation_error", details: parsed.error.issues[0]?.message },
      { status: 400 }
    );
  }

  const payload: CreateServicePayload = parsed.data;
  const adminClient = createServiceRoleClient();

  const { data: profile, error: profileError } = await adminClient
    .from("profiles")
    .select("salon_id, is_active, role")
    .eq("user_id", user.id)
    .maybeSingle<ProfileRow>();

  if (profileError || !profile || !profile.is_active) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  if (profile.role !== "admin") {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  if (payload.category_id !== undefined) {
    const { data: category, error: categoryError } = await adminClient
      .from("categories")
      .select("id")
      .eq("id", payload.category_id)
      .is("deleted_at", null)
      .maybeSingle<CategoryLookupRow>();

    if (categoryError) {
      return NextResponse.json({ error: "internal_error" }, { status: 500 });
    }

    if (!category) {
      return NextResponse.json(
        { error: "validation_error", details: "category_id inválido" },
        { status: 400 }
      );
    }
  }

  try {
    const { data: createdService, error: insertError } = await adminClient
      .from("services")
      .insert({
        salon_id: profile.salon_id,
        name: payload.name,
        description: payload.description ?? null,
        price: Math.round(payload.price * 100),
        promotional_price: payload.promotional_price != null ? Math.round(payload.promotional_price * 100) : null,
        duration_minutes: payload.duration_minutes,
        commission_plus: payload.commission_plus,
        category_id: payload.category_id ?? null,
        active: payload.active ?? true,
      })
      .select(
        "public_id, name, description, price, promotional_price, duration_minutes, commission_plus, category_id, active, created_at"
      )
      .maybeSingle<CreatedServiceRow>();

    if (insertError) {
      if (insertError.code === "23505") {
        return NextResponse.json({ error: "duplicate_name" }, { status: 409 });
      }

      throw insertError;
    }

    if (!createdService) {
      throw new Error("missing_created_service");
    }

    const response: CreatedService = {
      id: Number(createdService.public_id),
      name: createdService.name,
      description: createdService.description ?? null,
      price: Number(createdService.price) / 100,
      promotional_price: createdService.promotional_price != null ? Number(createdService.promotional_price) / 100 : null,
      duration_minutes: Number(createdService.duration_minutes),
      commission_plus: Number(createdService.commission_plus),
      category_id: createdService.category_id ?? null,
      active: Boolean(createdService.active),
      created_at: createdService.created_at,
    };

    return NextResponse.json(response, { status: 201 });
  } catch {
    return NextResponse.json({ error: "internal_error" }, { status: 500 });
  }
}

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
    .select("salon_id, is_active, role")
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
      promotional_price: row.promotional_price != null ? Number(row.promotional_price) : null,
      duration_minutes: Number(row.duration_minutes),
      commission_plus: Number(row.commission_plus),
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
