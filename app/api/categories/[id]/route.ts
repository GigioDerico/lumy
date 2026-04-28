// app/api/categories/[id]/route.ts
import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { createServerClient, createServiceRoleClient } from "@/lib/supabase/server";

const ALLOWED_ROLES = ["admin", "receptionist"] as const;

const ParamsSchema = z.object({
  id: z.coerce.number().int().min(1, "id inválido"),
});

const UpdateCategorySchema = z.object({
  name: z.string().min(1).max(100).optional(),
  description: z.string().max(500).optional().nullable(),
  color: z.string().max(20).optional(),
  icon: z.string().max(50).optional(),
  active: z.boolean().optional(),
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
  const parsed = UpdateCategorySchema.safeParse(body ?? {});
  if (!parsed.success) {
    return NextResponse.json({ error: "validation_error" }, { status: 400 });
  }

  const adminClient = createServiceRoleClient();
  const { data, error } = await adminClient
    .from("categories")
    .update({
      name: parsed.data.name,
      description: parsed.data.description,
      color: parsed.data.color,
      icon: parsed.data.icon,
      active: parsed.data.active,
    })
    .eq("id", parsedParams.data.id)
    .eq("salon_id", auth.profile.salon_id)
    .select("id, name, description, color, icon, active")
    .single();

  if (error) {
    if (error.message?.includes("unique")) {
      return NextResponse.json({ error: "duplicate_name" }, { status: 409 });
    }
    return NextResponse.json({ error: "internal_error" }, { status: 500 });
  }

  return NextResponse.json(data);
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
    .from("categories")
    .delete()
    .eq("id", parsedParams.data.id)
    .eq("salon_id", auth.profile.salon_id)
    .select("id");

  if (error) {
    return NextResponse.json({ error: "internal_error" }, { status: 500 });
  }

  if (!data || data.length === 0) {
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  }

  return NextResponse.json({ message: "Categoria excluída com sucesso" });
}
