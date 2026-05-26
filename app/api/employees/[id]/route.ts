import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import type {
  EmployeeDetail,
  UpdateEmployeePayload,
  UpdatedEmployee,
} from "@/features/employees/types";
import { createServerClient, createServiceRoleClient } from "@/lib/supabase/server";

const ParamsSchema = z.object({
  id: z.coerce.number().int().min(1),
});

const UpdateEmployeeSchema = z
  .object({
    name: z
      .string()
      .min(3, "nome deve ter ao menos 3 caracteres")
      .max(255)
      .transform((value) => value.trim())
      .optional(),
    email: z.string().email("e-mail inválido").optional(),
    phone: z
      .string()
      .regex(/^\(?[1-9]{2}\)?\s?[2-9]\d{3,4}-?\d{4}$/, "telefone inválido")
      .optional(),
    commission_rate: z.coerce.number().min(0).max(100).optional(),
    user_id: z.coerce.number().int().min(1).optional(),
  })
  .refine(
    (payload) =>
      payload.commission_rate !== undefined || payload.name !== undefined || payload.email !== undefined || payload.phone !== undefined || payload.user_id !== undefined,
    {
      message: "informe ao menos um campo para atualizar",
    }
  );

type ProfileRow = {
  role: string;
  salon_id: string;
  is_active: boolean;
};

type ExistingEmployeeRow = {
  id: string;
};

type ProfileLookupRow = {
  user_id: string;
};

type UpdatedEmployeeRow = {
  public_id: number;
  name: string;
  email: string | null;
  phone: string | null;
  commission_rate: number;
  updated_at: string;
};

type RawEmployeeDetailRow = {
  id: number;
  name: string;
  email: string | null;
  phone: string | null;
  user_id: number | null;
  total_services: number;
  total_commissions: number;
  commission_rate: number;
  created_at: string;
};

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const parsedParams = ParamsSchema.safeParse(await params);
  if (!parsedParams.success) {
    return NextResponse.json(
      { error: "validation_error", details: "id inválido" },
      { status: 400 }
    );
  }

  const employeeId = parsedParams.data.id;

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
    .select("role, salon_id, is_active")
    .eq("user_id", user.id)
    .maybeSingle<ProfileRow>();

  if (profileError || !profile || !profile.is_active) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  if (profile.role !== "admin") {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  try {
    const { data, error: rpcError } = await adminClient.rpc("get_employee_detail", {
      p_salon_id: profile.salon_id,
      p_employee_public_id: employeeId,
    });

    if (rpcError) {
      throw rpcError;
    }

    const row = data as RawEmployeeDetailRow | null;
    if (!row) {
      return NextResponse.json({ error: "not_found" }, { status: 404 });
    }

    const response: EmployeeDetail = {
      id: Number(row.id),
      name: row.name,
      email: row.email ?? null,
      phone: row.phone ?? null,
      user_id: row.user_id === null ? null : Number(row.user_id),
      total_services: Number(row.total_services),
      total_commissions: Number(row.total_commissions) / 100,
      commission_rate: Number(row.commission_rate),
      created_at: row.created_at,
    };

    return NextResponse.json(response, { status: 200 });
  } catch {
    return NextResponse.json({ error: "internal_error" }, { status: 500 });
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const parsedParams = ParamsSchema.safeParse(await params);
  if (!parsedParams.success) {
    return NextResponse.json(
      { error: "validation_error", details: "id inválido" },
      { status: 400 }
    );
  }

  const employeeId = parsedParams.data.id;

  const supabase = await createServerClient();
  const {
    data: { user },
    error: sessionError,
  } = await supabase.auth.getUser();

  if (sessionError || !user) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const rawBody = (await request.json().catch(() => null)) as unknown;
  const parsedBody = UpdateEmployeeSchema.safeParse(rawBody ?? {});
  if (!parsedBody.success) {
    return NextResponse.json(
      { error: "validation_error", details: parsedBody.error.issues[0]?.message },
      { status: 400 }
    );
  }

  const payload: UpdateEmployeePayload = parsedBody.data;
  const adminClient = createServiceRoleClient();

  const { data: profile, error: profileError } = await adminClient
    .from("profiles")
    .select("role, salon_id, is_active")
    .eq("user_id", user.id)
    .maybeSingle<ProfileRow>();

  if (profileError || !profile || !profile.is_active) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  if (profile.role !== "admin") {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  if (payload.email !== undefined) {
    const { data: existingByEmail, error: duplicateEmailError } = await adminClient
      .from("employees")
      .select("id")
      .eq("salon_id", profile.salon_id)
      .eq("email", payload.email)
      .neq("public_id", employeeId)
      .is("deleted_at", null)
      .limit(1)
      .maybeSingle<ExistingEmployeeRow>();

    if (duplicateEmailError) {
      return NextResponse.json({ error: "internal_error" }, { status: 500 });
    }

    if (existingByEmail) {
      return NextResponse.json({ error: "duplicate_email" }, { status: 409 });
    }
  }

  let resolvedUserId: string | null | undefined = undefined;
  if (payload.user_id !== undefined) {
    const { data: linkedProfile, error: linkedProfileError } = await adminClient
      .from("profiles")
      .select("user_id")
      .eq("public_id", payload.user_id)
      .eq("salon_id", profile.salon_id)
      .maybeSingle<ProfileLookupRow>();

    if (linkedProfileError) {
      return NextResponse.json({ error: "internal_error" }, { status: 500 });
    }

    if (!linkedProfile) {
      return NextResponse.json({ error: "user_not_found" }, { status: 422 });
    }

    const { data: existingByUser, error: duplicateUserError } = await adminClient
      .from("employees")
      .select("id")
      .eq("user_id", linkedProfile.user_id)
      .neq("public_id", employeeId)
      .is("deleted_at", null)
      .maybeSingle<ExistingEmployeeRow>();

    if (duplicateUserError) {
      return NextResponse.json({ error: "internal_error" }, { status: 500 });
    }

    if (existingByUser) {
      return NextResponse.json({ error: "duplicate_user" }, { status: 409 });
    }

    resolvedUserId = linkedProfile.user_id;
  }

  try {
    const updateData: Record<string, unknown> = {};
    if (payload.name !== undefined) {
      updateData.name = payload.name;
    }
    if (payload.email !== undefined) {
      updateData.email = payload.email;
    }
    if (payload.phone !== undefined) {
      updateData.phone = payload.phone;
    }
    if (payload.commission_rate !== undefined) {
      updateData.commission_rate = payload.commission_rate;
    }
    if (resolvedUserId !== undefined) {
      updateData.user_id = resolvedUserId;
    }

    const { data: updatedEmployee, error: updateError } = await adminClient
      .from("employees")
      .update(updateData)
      .eq("public_id", employeeId)
      .eq("salon_id", profile.salon_id)
      .is("deleted_at", null)
      .select("public_id, name, email, phone, commission_rate, updated_at")
      .maybeSingle<UpdatedEmployeeRow>();

    if (updateError) {
      if (updateError.code === "23505") {
        return NextResponse.json({ error: "duplicate_email" }, { status: 409 });
      }

      throw updateError;
    }

    if (!updatedEmployee) {
      return NextResponse.json({ error: "not_found" }, { status: 404 });
    }

    const response: UpdatedEmployee = {
      id: Number(updatedEmployee.public_id),
      name: updatedEmployee.name,
      email: updatedEmployee.email ?? null,
      phone: updatedEmployee.phone ?? null,
      commission_rate: updatedEmployee.commission_rate,
      updated_at: updatedEmployee.updated_at,
    };

    return NextResponse.json(response, { status: 200 });
  } catch {
    return NextResponse.json({ error: "internal_error" }, { status: 500 });
  }
}
