import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import type { AppointmentStatus, ConfirmAppointmentResponse } from "@/features/appointments/types";
import { createServerClient, createServiceRoleClient } from "@/lib/supabase/server";

const ParamsSchema = z.object({
  id: z.coerce.number().int().min(1),
});

const ALLOWED_ROLES = ["admin", "receptionist", "professional"] as const;

type ProfileRow = {
  role: string;
  salon_id: string;
  is_active: boolean;
};

type AppointmentRow = {
  id: string;
  public_id: number;
  status: AppointmentStatus;
  employee_id: string;
};

type OwnEmployeeRow = {
  id: string;
};

type ConfirmedAppointmentRow = {
  public_id: number;
  status: AppointmentStatus;
  updated_at: string;
};

export async function PATCH(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const parsedParams = ParamsSchema.safeParse(await params);
  if (!parsedParams.success) {
    return NextResponse.json({ error: "validation_error", details: "id inválido" }, { status: 400 });
  }

  const appointmentPublicId = parsedParams.data.id;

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

  if (!(ALLOWED_ROLES as readonly string[]).includes(profile.role)) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  const { data: appointment, error: appointmentError } = await adminClient
    .from("appointments")
    .select("id, public_id, status, employee_id")
    .eq("public_id", appointmentPublicId)
    .eq("salon_id", profile.salon_id)
    .is("deleted_at", null)
    .maybeSingle<AppointmentRow>();

  if (appointmentError) {
    return NextResponse.json({ error: "internal_error" }, { status: 500 });
  }

  if (!appointment) {
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  }

  if (profile.role === "professional") {
    const { data: ownEmployee, error: ownEmployeeError } = await adminClient
      .from("employees")
      .select("id")
      .eq("user_id", user.id)
      .eq("salon_id", profile.salon_id)
      .is("deleted_at", null)
      .maybeSingle<OwnEmployeeRow>();

    if (ownEmployeeError) {
      return NextResponse.json({ error: "internal_error" }, { status: 500 });
    }

    if (!ownEmployee || appointment.employee_id !== ownEmployee.id) {
      return NextResponse.json({ error: "forbidden" }, { status: 403 });
    }
  }

  if (appointment.status === "Confirmado" || appointment.status === "Finalizado") {
    return NextResponse.json({ error: "invalid_status_transition" }, { status: 422 });
  }

  try {
    const { data: updatedAppointment, error: updateError } = await adminClient
      .from("appointments")
      .update({ status: "Confirmado" })
      .eq("id", appointment.id)
      .eq("salon_id", profile.salon_id)
      .is("deleted_at", null)
      .neq("status", "Confirmado")
      .neq("status", "Finalizado")
      .select("public_id, status, updated_at")
      .maybeSingle<ConfirmedAppointmentRow>();

    if (updateError) {
      throw updateError;
    }

    if (!updatedAppointment) {
      const { data: latestState, error: latestStateError } = await adminClient
        .from("appointments")
        .select("status")
        .eq("id", appointment.id)
        .eq("salon_id", profile.salon_id)
        .is("deleted_at", null)
        .maybeSingle<{ status: AppointmentStatus }>();

      if (latestStateError) {
        throw latestStateError;
      }

      if (!latestState) {
        return NextResponse.json({ error: "not_found" }, { status: 404 });
      }

      if (latestState.status === "Confirmado" || latestState.status === "Finalizado") {
        return NextResponse.json({ error: "invalid_status_transition" }, { status: 422 });
      }

      return NextResponse.json({ error: "internal_error" }, { status: 500 });
    }

    const response: ConfirmAppointmentResponse = {
      id: Number(updatedAppointment.public_id),
      status: updatedAppointment.status,
      updated_at: updatedAppointment.updated_at,
    };

    return NextResponse.json(response, { status: 200 });
  } catch {
    return NextResponse.json({ error: "internal_error" }, { status: 500 });
  }
}
