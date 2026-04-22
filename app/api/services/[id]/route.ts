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
    price: z
      .number()
      .gt(0, "price deve ser maior que zero")
      .refine(hasAtMostTwoDecimals, "price deve ter no máximo 2 casas decimais")
      .optional(),
    commission_rate: z
      .number()
      .min(0, "commission_rate deve ser no mínimo 0")
      .max(100, "commission_rate deve ser no máximo 100")
      .optional(),
    active: z.boolean().optional(),
  })
  .refine((payload) => payload.price !== undefined || payload.commission_rate !== undefined || payload.active !== undefined, {
    message: "informe ao menos um campo para atualizar",
  });

type ProfileRow = {
  salon_id: string;
  is_active: boolean;
  role: string;
};

type ExistingServiceRow = {
  id: string;
};

type UpdatedServiceRow = {
  public_id: number;
  name: string;
  price: number;
  commission_rate: number;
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

  try {
    const updateData: Record<string, number | boolean> = {};
    if (payload.price !== undefined) {
      updateData.price = Math.round(payload.price * 100);
    }
    if (payload.commission_rate !== undefined) {
      updateData.commission_rate = payload.commission_rate;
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
      .select("public_id, name, price, commission_rate, active, updated_at")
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
      price: Number(updatedService.price) / 100,
      commission_rate: Number(updatedService.commission_rate),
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
