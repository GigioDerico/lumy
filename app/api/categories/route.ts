import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import type { Category, CreatedCategory, CreateCategoryPayload } from "@/features/services/types";
import { createServerClient, createServiceRoleClient } from "@/lib/supabase/server";

const CreateCategorySchema = z.object({
  name: z.string().trim().min(1, "nome obrigatório").max(100, "nome muito longo"),
});

type ProfileRow = {
  role: string;
  is_active: boolean;
};

export async function GET() {
  type CategoryRow = {
    id: number;
    name: string;
    created_at: string;
  };

  type ServiceCategoryRow = {
    category_id: number | null;
  };

  const mapRowsToCategories = (
    categoryRows: CategoryRow[],
    serviceRows: ServiceCategoryRow[]
  ): Category[] => {
    const counters = new Map<number, number>();

    for (const service of serviceRows) {
      if (service.category_id === null) continue;
      const key = Number(service.category_id);
      counters.set(key, (counters.get(key) ?? 0) + 1);
    }

    return categoryRows.map((category) => ({
      id: Number(category.id),
      name: category.name,
      created_at: category.created_at,
      service_count: counters.get(Number(category.id)) ?? 0,
    }));
  };

  try {
    const adminClient = createServiceRoleClient();

    const { data: rpcData, error: rpcError } = await adminClient.rpc("get_categories");

    if (!rpcError) {
      const categories = (rpcData as unknown as Category[]) ?? [];
      return NextResponse.json({ categories });
    }

    const { data: categoryRows, error: categoriesError } = await adminClient
      .from("categories")
      .select("id, name, created_at")
      .is("deleted_at", null)
      .order("name", { ascending: true })
      .returns<CategoryRow[]>();

    if (categoriesError) {
      return NextResponse.json({ error: "internal_error" }, { status: 500 });
    }

    const { data: serviceRows, error: servicesError } = await adminClient
      .from("services")
      .select("category_id")
      .is("deleted_at", null)
      .not("category_id", "is", null)
      .returns<ServiceCategoryRow[]>();

    if (servicesError) {
      return NextResponse.json({ error: "internal_error" }, { status: 500 });
    }

    const categories = mapRowsToCategories(categoryRows ?? [], serviceRows ?? []);
    return NextResponse.json({ categories });
  } catch {
    const supabase = await createServerClient();
    const { data, error } = await supabase
      .from("categories")
      .select("id, name, created_at")
      .is("deleted_at", null)
      .order("name", { ascending: true });

    if (error) {
      return NextResponse.json({ error: "internal_error" }, { status: 500 });
    }

    const categories: Category[] = (data ?? []).map((category) => ({
      id: Number(category.id),
      name: category.name,
      created_at: category.created_at,
      service_count: 0,
    }));

    return NextResponse.json({ categories });
  }
}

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
  const parsed = CreateCategorySchema.safeParse(rawBody ?? {});
  if (!parsed.success) {
    return NextResponse.json(
      { error: "validation_error", details: parsed.error.issues[0]?.message },
      { status: 400 }
    );
  }

  const payload: CreateCategoryPayload = parsed.data;
  const adminClient = createServiceRoleClient();

  const { data: profile, error: profileError } = await adminClient
    .from("profiles")
    .select("role, is_active")
    .eq("user_id", user.id)
    .maybeSingle<ProfileRow>();

  if (profileError || !profile || !profile.is_active) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  if (profile.role !== "admin") {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  try {
    const { data: createdCategory, error: insertError } = await adminClient
      .from("categories")
      .insert({ name: payload.name })
      .select("id, name, created_at")
      .maybeSingle<CreatedCategory>();

    if (insertError) {
      if (insertError.code === "23505") {
        return NextResponse.json({ error: "duplicate_name" }, { status: 409 });
      }

      throw insertError;
    }

    if (!createdCategory) {
      throw new Error("missing_created_category");
    }

    return NextResponse.json(createdCategory, { status: 201 });
  } catch {
    return NextResponse.json({ error: "internal_error" }, { status: 500 });
  }
}
