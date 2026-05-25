// app/api/packages/[id]/route.ts
import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { createServerClient, createServiceRoleClient } from "@/lib/supabase/server";

const ALLOWED_ROLES = ["admin", "receptionist"] as const;

const ParamsSchema = z.object({
  id: z.coerce.number().int().min(1, "id inválido"),
});

const UpdatePackageSchema = z.object({
  name: z.string().min(1).max(255).optional(),
  description: z.string().max(500).optional().nullable(),
  duration_minutes: z.number().int().min(0).optional(),
  discount_percent: z.number().int().min(0).max(100).optional(),
  price: z.number().int().positive().optional(),
  original_price: z.number().int().positive().optional(),
  active: z.boolean().optional(),
  service_ids: z.array(z.coerce.number().int().positive()).optional(),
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

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const parsedParams = ParamsSchema.safeParse(await params);
  if (!parsedParams.success) {
    return NextResponse.json({ error: "validation_error" }, { status: 400 });
  }

  const auth = await getAuthenticatedProfile();
  if (auth.unauthorized) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (auth.forbidden) return NextResponse.json({ error: "forbidden" }, { status: 403 });

  const body = (await request.json().catch(() => null)) as unknown;
  const parsed = UpdatePackageSchema.safeParse(body ?? {});
  if (!parsed.success) {
    return NextResponse.json({ error: "validation_error" }, { status: 400 });
  }

  const adminClient = createServiceRoleClient();

  // Atualizar pacote
  const updateData: Record<string, unknown> = {};
  if (parsed.data.name !== undefined) updateData.name = parsed.data.name;
  if (parsed.data.description !== undefined) updateData.description = parsed.data.description;
  if (parsed.data.duration_minutes !== undefined) updateData.duration_minutes = parsed.data.duration_minutes;
  if (parsed.data.discount_percent !== undefined) updateData.discount_percent = parsed.data.discount_percent;
  if (parsed.data.price !== undefined) updateData.price = parsed.data.price;
  if (parsed.data.original_price !== undefined) updateData.original_price = parsed.data.original_price;
  if (parsed.data.active !== undefined) updateData.active = parsed.data.active;

  const { data: pkg, error: pkgError } = await adminClient
    .from("packages")
    .update(updateData)
    .eq("public_id", parsedParams.data.id)
    .eq("salon_id", auth.profile.salon_id)
    .select("id, public_id, name")
    .single();

  if (pkgError) {
    if (pkgError.message?.includes("unique")) {
      return NextResponse.json({ error: "duplicate_name" }, { status: 409 });
    }
    return NextResponse.json({ error: "internal_error" }, { status: 500 });
  }

  // Atualizar serviços vinculados se fornecido
  if (parsed.data.service_ids !== undefined) {
    const { data: serviceRows, error: svcLookupError } = await adminClient
      .from("services")
      .select("id")
      .eq("salon_id", auth.profile.salon_id)
      .in("public_id", parsed.data.service_ids);

    if (svcLookupError || !serviceRows || serviceRows.length !== parsed.data.service_ids.length) {
      return NextResponse.json({ error: "invalid_service_ids" }, { status: 400 });
    }

    await adminClient.from("package_services").delete().eq("package_id", pkg.id);
    const links = serviceRows.map((s) => ({ package_id: pkg.id, service_id: s.id }));
    const { error: linkError } = await adminClient.from("package_services").insert(links);
    if (linkError) {
      return NextResponse.json({ error: "internal_error" }, { status: 500 });
    }
  }

  return NextResponse.json({ id: pkg.public_id, name: pkg.name });
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const parsedParams = ParamsSchema.safeParse(await params);
  if (!parsedParams.success) {
    return NextResponse.json({ error: "validation_error" }, { status: 400 });
  }

  const auth = await getAuthenticatedProfile();
  if (auth.unauthorized) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (auth.forbidden) return NextResponse.json({ error: "forbidden" }, { status: 403 });

  const adminClient = createServiceRoleClient();
  const { data, error } = await adminClient
    .from("packages")
    .delete()
    .eq("public_id", parsedParams.data.id)
    .eq("salon_id", auth.profile.salon_id)
    .select("id");

  if (error) {
    return NextResponse.json({ error: "internal_error" }, { status: 500 });
  }

  if (!data || data.length === 0) {
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  }

  return NextResponse.json({ message: "Pacote excluído com sucesso" });
}
