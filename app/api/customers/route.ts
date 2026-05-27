import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { formatBirthday, parseBirthdayInput } from "@/features/customers/birthday";
import { createServerClient, createServiceRoleClient } from "@/lib/supabase/server";
import type { CreatedCustomer, Customer, CustomersResponse } from "@/features/customers/types";

const ALLOWED_ROLES = ["admin", "receptionist"] as const;
const READ_ALLOWED_ROLES = ["admin", "receptionist", "professional"] as const;

const QuerySchema = z.object({
  page:   z.coerce.number().int().min(1).default(1),
  limit:  z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().default(""),
});

type RpcResult = {
  customers: RawCustomer[];
  total_count: number;
};

type RawCustomer = {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  birth_day: number | null;
  birth_month: number | null;
  birth_year: number | null;
  preferences: { favorite_services?: number[]; notes?: string | null } | null;
  created_at: string;
  total_appointments: number;
  last_appointment: string | null;
  total_spent: number;
};

const CreateCustomerSchema = z.object({
  name:        z.string().min(3, "nome deve ter ao menos 3 caracteres").max(255).transform((s) => s.trim()),
  email:       z.string().email("e-mail inválido").optional(),
  phone:       z.string().regex(/^\(?[1-9]{2}\)?\s?[2-9]\d{3,4}-?\d{4}$/, "telefone inválido").optional(),
  birthday:    z.string().optional().nullable(),
  preferences: z
    .object({
      favorite_services: z.array(z.number()).optional(),
      notes:             z.string().optional().nullable(),
    })
    .optional()
    .nullable(),
});

export async function POST(request: Request) {
  const supabase = await createServerClient();
  const {
    data: { user },
    error: sessionError,
  } = await supabase.auth.getUser();

  if (sessionError || !user) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const body = await request.json().catch(() => null) as unknown;
  const parsed = CreateCustomerSchema.safeParse(body ?? {});
  if (!parsed.success) {
    return NextResponse.json(
      { error: "validation_error", details: parsed.error.issues[0]?.message },
      { status: 400 }
    );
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

  const { name, email, phone, preferences } = parsed.data;
  const birthday = parseBirthdayInput(parsed.data.birthday);

  if (birthday === null) {
    return NextResponse.json(
      { error: "validation_error", details: "aniversário inválido" },
      { status: 400 }
    );
  }

  if (email) {
    const { data: existing } = await adminClient
      .from("customers")
      .select("id")
      .eq("salon_id", profile.salon_id)
      .eq("email", email)
      .maybeSingle();
    if (existing) {
      return NextResponse.json({ error: "duplicate_email" }, { status: 409 });
    }
  }

  try {
    const { data: newCustomer, error: insertError } = await adminClient
      .from("customers")
      .insert({
        salon_id:    profile.salon_id,
        name,
        email:       email ?? null,
        phone:       phone ?? null,
        birth_day:   birthday.birth_day,
        birth_month: birthday.birth_month,
        birth_year:  birthday.birth_year,
        preferences: preferences ?? null,
      })
      .select("id, name, email, phone, birth_day, birth_month, birth_year, preferences, created_at")
      .single<Omit<CreatedCustomer, "birthday">>();

    if (insertError) throw insertError;

    return NextResponse.json({
      ...newCustomer,
      birthday: formatBirthday(newCustomer),
    }, { status: 201 });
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
      { error: "invalid_params", details: parsed.error.issues[0]?.message },
      { status: 400 }
    );
  }

  const { page, limit, search } = parsed.data;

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

  try {
    const { data, error: rpcError } = await adminClient.rpc("get_customers_list", {
      p_salon_id: profile.salon_id,
      p_search:   search,
      p_limit:    limit,
      p_offset:   (page - 1) * limit,
    });

    if (rpcError) throw rpcError;

    const result = data as unknown as RpcResult;
    const total = Number(result.total_count);

    const canViewFinancials = profile.role === "admin" || profile.role === "receptionist";
    const customers: Customer[] = result.customers.map((row) => ({
      id:                  row.id,
      name:                row.name,
      email:               row.email ?? null,
      phone:               row.phone ?? null,
      birth_day:           row.birth_day ?? null,
      birth_month:         row.birth_month ?? null,
      birth_year:          row.birth_year ?? null,
      birthday:            formatBirthday(row),
      preferences:         row.preferences ?? null,
      created_at:          row.created_at,
      total_appointments:  Number(row.total_appointments),
      total_spent:         canViewFinancials ? Number(row.total_spent) / 100 : 0,
      last_appointment:    row.last_appointment ?? null,
    }));

    const response: CustomersResponse = {
      page,
      limit,
      total,
      pages: Math.ceil(total / limit),
      customers,
    };

    return NextResponse.json(response);
  } catch {
    return NextResponse.json({ error: "internal_error" }, { status: 500 });
  }
}
