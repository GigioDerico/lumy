// app/api/packages/route.ts
import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { createServerClient, createServiceRoleClient } from "@/lib/supabase/server";

const ALLOWED_ROLES = ["admin", "receptionist"] as const;

const ListPackagesSchema = z.object({
  search: z.string().optional(),
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(100).optional().default(20),
});

const CreatePackageSchema = z.object({
  name: z.string().min(1).max(255),
  description: z.string().max(500).optional(),
  duration_minutes: z.number().int().min(0),
  discount_percent: z.number().int().min(0).max(100),
  price: z.number().int().positive(),
  original_price: z.number().int().positive(),
  active: z.boolean().optional().default(true),
  service_ids: z.array(z.coerce.number().int().positive()).min(1),
});

async function getAuthenticatedProfile() {
  const supabase = await createServerClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) return { unauthorized: true as const };

  const adminClient = createServiceRoleClient();
  const { data: profile, error: profileError } = await adminClient
    .from("profiles")
    .select("role, salon_id")
    .eq("user_id", user.id)
    .maybeSingle<{ role: string; salon_id: string }>();

  if (profileError || !profile) return { unauthorized: true as const };
  if (!(ALLOWED_ROLES as readonly string[]).includes(profile.role)) {
    return { unauthorized: false as const, forbidden: true as const, profile };
  }
  return { unauthorized: false as const, forbidden: false as const, profile };
}

export async function GET(request: NextRequest) {
  const auth = await getAuthenticatedProfile();
  if (auth.unauthorized) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (auth.forbidden) return NextResponse.json({ error: "forbidden" }, { status: 403 });

  const { searchParams } = new URL(request.url);
  const parsed = ListPackagesSchema.safeParse({
    search: searchParams.get("search") ?? undefined,
    page: searchParams.get("page") ?? undefined,
    limit: searchParams.get("limit") ?? undefined,
  });
  if (!parsed.success) {
    return NextResponse.json({ error: "validation_error" }, { status: 400 });
  }

  const { search, page, limit } = parsed.data;
  const offset = (page - 1) * limit;

  const adminClient = createServiceRoleClient();
  const { data, error } = await adminClient.rpc("get_packages_list", {
    p_salon_id: auth.profile.salon_id,
    p_search: search ?? null,
    p_limit: limit,
    p_offset: offset,
  });

  if (error) return NextResponse.json({ error: "internal_error" }, { status: 500 });

  return NextResponse.json(data);
}

export async function POST(request: NextRequest) {
  const auth = await getAuthenticatedProfile();
  if (auth.unauthorized) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (auth.forbidden) return NextResponse.json({ error: "forbidden" }, { status: 403 });

  const body = (await request.json().catch(() => null)) as unknown;
  const parsed = CreatePackageSchema.safeParse(body ?? {});
  if (!parsed.success) {
    return NextResponse.json({ error: "validation_error", details: parsed.error.issues }, { status: 400 });
  }

  const { name, description, duration_minutes, discount_percent, price, original_price, active, service_ids } = parsed.data;
  const adminClient = createServiceRoleClient();

  // Criar pacote
  const { data: pkg, error: pkgError } = await adminClient
    .from("packages")
    .insert({
      salon_id: auth.profile.salon_id,
      name,
      description: description ?? null,
      duration_minutes,
      discount_percent,
      price,
      original_price,
      active,
    })
    .select("id, public_id, name")
    .single();

  if (pkgError) {
    if (pkgError.message?.includes("unique")) {
      return NextResponse.json({ error: "duplicate_name" }, { status: 409 });
    }
    return NextResponse.json({ error: "internal_error" }, { status: 500 });
  }

  // Resolver public_ids → UUIDs internos de services
  const { data: serviceRows, error: svcLookupError } = await adminClient
    .from("services")
    .select("id")
    .eq("salon_id", auth.profile.salon_id)
    .in("public_id", service_ids);

  if (svcLookupError || !serviceRows || serviceRows.length !== service_ids.length) {
    await adminClient.from("packages").delete().eq("id", pkg.id);
    return NextResponse.json({ error: "invalid_service_ids" }, { status: 400 });
  }

  // Vincular serviços
  const links = serviceRows.map((s) => ({ package_id: pkg.id, service_id: s.id }));
  const { error: linkError } = await adminClient.from("package_services").insert(links);

  if (linkError) {
    // Rollback: deletar pacote
    await adminClient.from("packages").delete().eq("id", pkg.id);
    return NextResponse.json({ error: "internal_error" }, { status: 500 });
  }

  return NextResponse.json({ id: pkg.public_id, name: pkg.name }, { status: 201 });
}
