import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { formatBirthday, parseBirthdayInput } from "@/features/customers/birthday";
import type { CustomerDetailResponse, UpdatedCustomer } from "@/features/customers/types";
import { createServerClient, createServiceRoleClient } from "@/lib/supabase/server";

const ALLOWED_ROLES = ["admin", "receptionist"] as const;
const READ_ALLOWED_ROLES = ["admin", "receptionist", "professional"] as const;

const PHONE_REGEX = /^\(?[1-9]{2}\)?\s?[2-9]\d{3,4}-?\d{4}$/;

const ParamsSchema = z.object({
  id: z.string().uuid("id inválido"),
});

const UpdateCustomerSchema = z.object({
  name: z.string().trim().min(3, "nome deve ter ao menos 3 caracteres").max(255, "nome muito longo"),
  email: z.string().email("e-mail inválido").nullable(),
  phone: z.string().regex(PHONE_REGEX, "telefone inválido").nullable(),
  birthday: z.string().nullable(),
  preferences: z
    .object({
      favorite_services: z.array(z.number()).optional(),
      notes: z.string().nullable().optional(),
    })
    .nullable(),
});

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const parsedParams = ParamsSchema.safeParse(await params);
  if (!parsedParams.success) {
    return NextResponse.json({ error: "validation_error" }, { status: 400 });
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
    .select("role, salon_id")
    .eq("user_id", user.id)
    .maybeSingle<{ role: string; salon_id: string }>();

  if (profileError || !profile) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  if (!(READ_ALLOWED_ROLES as readonly string[]).includes(profile.role)) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  const { data, error } = await adminClient.rpc("get_customer_detail", {
    p_customer_id: parsedParams.data.id,
    p_salon_id: profile.salon_id,
  });

  if (error) {
    return NextResponse.json({ error: "fetch_error" }, { status: 500 });
  }

  if (!data) {
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  }

  const result = data as unknown as CustomerDetailResponse;
  const canViewFinancials = profile.role === "admin" || profile.role === "receptionist";

  return NextResponse.json({
    ...result,
    birthday: formatBirthday(result),
    total_spent: canViewFinancials ? result.total_spent / 100 : 0,
    service_history: result.service_history.map((entry) => ({
      ...entry,
      price: canViewFinancials ? entry.price / 100 : 0,
    })),
  });
}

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

  const adminClient = createServiceRoleClient();

  const { data: profile, error: profileError } = await adminClient
    .from("profiles")
    .select("role, salon_id")
    .eq("user_id", user.id)
    .maybeSingle<{ role: string; salon_id: string }>();

  if (profileError || !profile) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  if (!(ALLOWED_ROLES as readonly string[]).includes(profile.role)) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  const rawBody = await request.json().catch(() => null) as unknown;
  const parsedBody = UpdateCustomerSchema.safeParse(rawBody ?? {});
  if (!parsedBody.success) {
    return NextResponse.json(
      { error: "validation_error", details: parsedBody.error.issues[0]?.message },
      { status: 400 }
    );
  }

  const customerId = parsedParams.data.id;
  const { name, email, phone, preferences } = parsedBody.data;
  const birthday = parseBirthdayInput(parsedBody.data.birthday);

  if (birthday === null) {
    return NextResponse.json(
      { error: "validation_error", details: "aniversário inválido" },
      { status: 400 }
    );
  }

  const { data: existingCustomer, error: existingError } = await adminClient
    .from("customers")
    .select("id")
    .eq("id", customerId)
    .eq("salon_id", profile.salon_id)
    .is("deleted_at", null)
    .maybeSingle<{ id: string }>();

  if (existingError) {
    return NextResponse.json({ error: "internal_error" }, { status: 500 });
  }

  if (!existingCustomer) {
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  }

  if (email !== null) {
    const { data: duplicate, error: duplicateError } = await adminClient
      .from("customers")
      .select("id")
      .eq("salon_id", profile.salon_id)
      .eq("email", email)
      .neq("id", customerId)
      .is("deleted_at", null)
      .maybeSingle<{ id: string }>();

    if (duplicateError) {
      return NextResponse.json({ error: "internal_error" }, { status: 500 });
    }

    if (duplicate) {
      return NextResponse.json({ error: "duplicate_email" }, { status: 409 });
    }
  }

  const { data: updatedCustomer, error: updateError } = await adminClient
    .from("customers")
    .update({
      name,
      email,
      phone,
      birth_day: birthday.birth_day,
      birth_month: birthday.birth_month,
      birth_year: birthday.birth_year,
      preferences,
    })
    .eq("id", customerId)
    .eq("salon_id", profile.salon_id)
    .is("deleted_at", null)
    .select("id, name, email, phone, birth_day, birth_month, birth_year, preferences, updated_at")
    .maybeSingle<Omit<UpdatedCustomer, "birthday">>();

  if (updateError) {
    return NextResponse.json({ error: "internal_error" }, { status: 500 });
  }

  if (!updatedCustomer) {
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  }

  return NextResponse.json({
    ...updatedCustomer,
    birthday: formatBirthday(updatedCustomer),
  });
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const parsedParams = ParamsSchema.safeParse(await params);
  if (!parsedParams.success) {
    return NextResponse.json({ error: "validation_error" }, { status: 400 });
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
    .select("role, salon_id")
    .eq("user_id", user.id)
    .maybeSingle<{ role: string; salon_id: string }>();

  if (profileError || !profile) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  if (profile.role !== "admin") {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  const { data: deleted, error: deleteError } = await adminClient
    .from("customers")
    .update({ deleted_at: new Date().toISOString() })
    .eq("id", parsedParams.data.id)
    .eq("salon_id", profile.salon_id)
    .is("deleted_at", null)
    .select("id");

  if (deleteError) {
    return NextResponse.json({ error: "internal_error" }, { status: 500 });
  }

  if (!deleted || deleted.length === 0) {
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  }

  return NextResponse.json({ message: "Cliente deletado com sucesso" });
}
