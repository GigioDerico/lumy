import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import type { UpdatedService, UpdateServicePayload } from "@/features/services/types";
import { createServerClient, createServiceRoleClient } from "@/lib/supabase/server";

const hasAtMostTwoDecimals = (value: number) => {
  const scaled = value * 100;
  return Math.abs(scaled - Math.round(scaled)) < 1e-9;
};

const ParamsSchema = z.object({
  id: z.coerce.number().int().min(1, "id inválido"),
});

const UpdateServiceSchema = z
  .object({
    name: z.string().trim().min(1, "name obrigatório").max(255, "name muito longo").optional(),
    description: z
      .string()
      .trim()
      .optional()
      .nullable()
      .transform((value) => (value === "" ? null : value)),
    price: z
      .number()
      .gt(0, "price deve ser maior que zero")
      .refine(hasAtMostTwoDecimals, "price deve ter no máximo 2 casas decimais")
      .optional(),
    promotional_price: z
      .number()
      .gt(0, "promotional_price deve ser maior que zero")
      .refine(hasAtMostTwoDecimals, "promotional_price deve ter no máximo 2 casas decimais")
      .nullable()
      .optional(),
    duration_minutes: z.number().int().gt(0, "duration_minutes deve ser maior que zero").optional(),
    commission_plus: z
      .number()
      .min(0, "commission_plus deve ser no mínimo 0")
      .max(100, "commission_plus deve ser no máximo 100")
      .optional(),
    category_id: z.number().int().min(1).nullable().optional(),
    active: z.boolean().optional(),
  })
  .refine(
    (payload) =>
      payload.name !== undefined ||
      payload.description !== undefined ||
      payload.price !== undefined ||
      payload.promotional_price !== undefined ||
      payload.duration_minutes !== undefined ||
      payload.commission_plus !== undefined ||
      payload.category_id !== undefined ||
      payload.active !== undefined,
    {
      message: "informe ao menos um campo para atualizar",
    }
  );

type ProfileRow = {
  salon_id: string;
  is_active: boolean;
  role: string;
};

type ExistingServiceRow = {
  id: string;
};

type CategoryLookupRow = {
  id: number;
};

type UpdatedServiceRow = {
  public_id: number;
  name: string;
  description: string | null;
  price: number;
  promotional_price: number | null;
  duration_minutes: number;
  commission_plus: number;
  category_id: number | null;
  active: boolean;
  updated_at: string;
};

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const parsedParams = ParamsSchema.safeParse(await params);
  if (!parsedParams.success) {
    return NextResponse.json(
      { error: "validation_error", details: parsedParams.error.issues[0]?.message },
      { status: 400 }
    );
  }

  const supabase = await createServerClient();
  const {
    data: { user },
    error: sessionError,
  } = await supabase.auth.getUser();

  if (sessionError || !user) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const rawBody = (await request.json().catch(() => null)) as unknown;
  const parsedBody = UpdateServiceSchema.safeParse(rawBody ?? {});
  if (!parsedBody.success) {
    return NextResponse.json(
      { error: "validation_error", details: parsedBody.error.issues[0]?.message },
      { status: 400 }
    );
  }

  const payload: UpdateServicePayload = parsedBody.data;
  const serviceId = parsedParams.data.id;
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

  const { data: existingService, error: existingError } = await adminClient
    .from("services")
    .select("id")
    .eq("public_id", serviceId)
    .eq("salon_id", profile.salon_id)
    .is("deleted_at", null)
    .maybeSingle<ExistingServiceRow>();

  if (existingError) {
    return NextResponse.json({ error: "internal_error" }, { status: 500 });
  }

  if (!existingService) {
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  }

  if (payload.category_id !== undefined && payload.category_id !== null) {
    const { data: category, error: categoryError } = await adminClient
      .from("categories")
      .select("id")
      .eq("id", payload.category_id)
      .eq("salon_id", profile.salon_id)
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
    const updateData: Record<string, string | number | boolean | null> = {};
    if (payload.name !== undefined) {
      updateData.name = payload.name;
    }
    if (payload.description !== undefined) {
      updateData.description = payload.description ?? null;
    }
    if (payload.price !== undefined) {
      updateData.price = Math.round(payload.price * 100);
    }
    if (payload.promotional_price !== undefined) {
      updateData.promotional_price = payload.promotional_price != null ? Math.round(payload.promotional_price * 100) : null;
    }
    if (payload.duration_minutes !== undefined) {
      updateData.duration_minutes = payload.duration_minutes;
    }
    if (payload.commission_plus !== undefined) {
      updateData.commission_plus = payload.commission_plus;
    }
    if (payload.category_id !== undefined) {
      updateData.category_id = payload.category_id;
    }
    if (payload.active !== undefined) {
      updateData.active = payload.active;
    }

    const { data: updatedService, error: updateError } = await adminClient
      .from("services")
      .update(updateData)
      .eq("public_id", serviceId)
      .eq("salon_id", profile.salon_id)
      .is("deleted_at", null)
      .select("public_id, name, description, price, promotional_price, duration_minutes, commission_plus, category_id, active, updated_at")
      .maybeSingle<UpdatedServiceRow>();

    if (updateError) {
      if (updateError.code === "23505") {
        return NextResponse.json({ error: "duplicate_name" }, { status: 409 });
      }

      throw updateError;
    }

    if (!updatedService) {
      return NextResponse.json({ error: "not_found" }, { status: 404 });
    }

    const response: UpdatedService = {
      id: Number(updatedService.public_id),
      name: updatedService.name,
      description: updatedService.description ?? null,
      price: Number(updatedService.price) / 100,
      promotional_price: updatedService.promotional_price != null ? Number(updatedService.promotional_price) / 100 : null,
      duration_minutes: Number(updatedService.duration_minutes),
      commission_plus: Number(updatedService.commission_plus),
      category_id: updatedService.category_id ?? null,
      active: Boolean(updatedService.active),
      updated_at: updatedService.updated_at,
    };

    return NextResponse.json(response, { status: 200 });
  } catch {
    return NextResponse.json({ error: "internal_error" }, { status: 500 });
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const parsedParams = ParamsSchema.safeParse(await params);
  if (!parsedParams.success) {
    return NextResponse.json(
      { error: "validation_error", details: parsedParams.error.issues[0]?.message },
      { status: 400 }
    );
  }

  const supabase = await createServerClient();
  const {
    data: { user },
    error: sessionError,
  } = await supabase.auth.getUser();

  if (sessionError || !user) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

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

  const { data: deletedRows, error: deleteError } = await adminClient
    .from("services")
    .update({ deleted_at: new Date().toISOString() })
    .eq("public_id", parsedParams.data.id)
    .eq("salon_id", profile.salon_id)
    .is("deleted_at", null)
    .select("id");

  if (deleteError) {
    return NextResponse.json({ error: "internal_error" }, { status: 500 });
  }

  if (!deletedRows || deletedRows.length === 0) {
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  }

  return NextResponse.json({ message: "Serviço deletado com sucesso" }, { status: 200 });
}
