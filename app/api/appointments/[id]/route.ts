import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { createServerClient, createServiceRoleClient } from "@/lib/supabase/server";
import type {
  AppointmentStatus,
  DeleteAppointmentResponse,
  UpdatedAppointment,
} from "@/features/appointments/types";

const ALLOWED_ROLES = ["admin", "receptionist", "professional"] as const;

const ParamsSchema = z.object({
  id: z.string().uuid("id de agendamento inválido"),
});

const UpdateAppointmentSchema = z
  .object({
    start_time: z.string().datetime({ offset: true, message: "start_time deve ser ISO 8601 válido" }).optional(),
    employee_id: z.coerce.number().int().min(1, "employee_id inválido").optional(),
    service_id: z.coerce.number().int().min(1, "service_id inválido").optional(),
    status: z.enum(["Confirmado", "Pendente", "Finalizado", "Cancelado"]).optional(),
    notes: z.string().nullable().optional(),
  })
  .refine(
    (d) =>
      d.start_time !== undefined ||
      d.employee_id !== undefined ||
      d.service_id !== undefined ||
      d.status !== undefined ||
      d.notes !== undefined,
    { message: "informe ao menos um campo para atualizar" }
  );

type ProfileRow = { role: string; salon_id: string };

type AppointmentWithService = {
  id: string;
  status: string;
  start_time: string;
  end_time: string;
  employee_id: string;
  service_id: string;
  services: { duration_minutes: number };
};

type EmployeeLookupRow = { id: string };
type ServiceLookupRow = { id: string; duration_minutes: number };

type UpdatedAppointmentRow = {
  id: string;
  start_time: string;
  end_time: string;
  employee_id: string;
  status: string;
  notes: string | null;
  updated_at: string;
};

type DeleteProfileRow = {
  role: string;
  salon_id: string;
  is_active: boolean;
};

type DeletedAppointmentRow = {
  id: string;
};

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  // 1. Parse path param
  const parsedParams = ParamsSchema.safeParse(await params);
  if (!parsedParams.success) {
    return NextResponse.json(
      { error: "validation_error", details: "id de agendamento inválido" },
      { status: 400 }
    );
  }
  const appointmentId = parsedParams.data.id;

  // 2. Auth
  const supabase = await createServerClient();
  const {
    data: { user },
    error: sessionError,
  } = await supabase.auth.getUser();
  if (sessionError || !user) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  // 3. Parse body
  const rawBody = (await request.json().catch(() => null)) as unknown;
  const parsedBody = UpdateAppointmentSchema.safeParse(rawBody ?? {});
  if (!parsedBody.success) {
    return NextResponse.json(
      { error: "validation_error", details: parsedBody.error.issues[0]?.message },
      { status: 400 }
    );
  }
  const payload = parsedBody.data;

  // 4. Profile
  const adminClient = createServiceRoleClient();
  const { data: profile } = await adminClient
    .from("profiles")
    .select("role, salon_id")
    .eq("user_id", user.id)
    .maybeSingle<ProfileRow>();
  if (!profile) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  if (!(ALLOWED_ROLES as readonly string[]).includes(profile.role)) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  // 5A. Restrição de profissional — campos proibidos
  if (
    profile.role === "professional" &&
    (payload.start_time !== undefined ||
      payload.employee_id !== undefined ||
      payload.service_id !== undefined)
  ) {
    return NextResponse.json(
      {
        error: "forbidden_field",
        details: "profissional não pode alterar start_time, employee_id ou service_id",
      },
      { status: 403 }
    );
  }

  // 6. Buscar agendamento atual com duração do serviço
  const { data: appointment } = await adminClient
    .from("appointments")
    .select("id, status, start_time, end_time, employee_id, service_id, services(duration_minutes)")
    .eq("id", appointmentId)
    .eq("salon_id", profile.salon_id)
    .is("deleted_at", null)
    .maybeSingle<AppointmentWithService>();
  if (!appointment) {
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  }

  // 5B. Restrição de profissional — agendamento próprio
  if (profile.role === "professional") {
    const { data: ownEmp } = await adminClient
      .from("employees")
      .select("id")
      .eq("user_id", user.id)
      .eq("salon_id", profile.salon_id)
      .is("deleted_at", null)
      .maybeSingle<{ id: string }>();
    if (!ownEmp || appointment.employee_id !== ownEmp.id) {
      return NextResponse.json({ error: "forbidden" }, { status: 403 });
    }
  }

  // 7. Verificar estado editável (status terminal)
  const terminalStatuses = ["Cancelado", "Finalizado"] as const;
  if (
    (payload.start_time !== undefined ||
      payload.employee_id !== undefined ||
      payload.service_id !== undefined) &&
    (terminalStatuses as readonly string[]).includes(appointment.status)
  ) {
    return NextResponse.json(
      {
        error: "appointment_not_editable",
        details:
          "agendamentos Cancelados ou Finalizados não podem ter horário, serviço ou colaborador alterados",
      },
      { status: 422 }
    );
  }

  // 8. Validar employee_id (se fornecido) por public_id
  let nextEmployeeId = appointment.employee_id;
  if (payload.employee_id !== undefined) {
    const { data: emp } = await adminClient
      .from("employees")
      .select("id")
      .eq("public_id", payload.employee_id)
      .eq("salon_id", profile.salon_id)
      .is("deleted_at", null)
      .maybeSingle<EmployeeLookupRow>();
    if (!emp) {
      return NextResponse.json({ error: "employee_not_found" }, { status: 422 });
    }
    nextEmployeeId = emp.id;
  }

  // 8B. Validar service_id (se fornecido) por public_id
  let nextServiceId = appointment.service_id;
  let effectiveDurationMinutes = appointment.services.duration_minutes;
  if (payload.service_id !== undefined) {
    const { data: service } = await adminClient
      .from("services")
      .select("id, duration_minutes")
      .eq("public_id", payload.service_id)
      .eq("salon_id", profile.salon_id)
      .is("deleted_at", null)
      .maybeSingle<ServiceLookupRow>();
    if (!service) {
      return NextResponse.json({ error: "service_not_found" }, { status: 422 });
    }
    nextServiceId = service.id;
    effectiveDurationMinutes = service.duration_minutes;
  }

  // 9. Calcular end_time se necessário
  const needsTimeRecalc =
    payload.start_time !== undefined ||
    payload.employee_id !== undefined ||
    payload.service_id !== undefined;
  const effectiveStartTime = payload.start_time ?? appointment.start_time;
  const effectiveEmployeeId = nextEmployeeId;
  let newEndTime: string | undefined;

  if (needsTimeRecalc) {
    const durationMs = effectiveDurationMinutes * 60 * 1000;
    newEndTime = new Date(new Date(effectiveStartTime).getTime() + durationMs).toISOString();

    // 10. Verificar conflito de horário
    const { data: conflicts } = await adminClient
      .from("appointments")
      .select("id")
      .eq("employee_id", effectiveEmployeeId)
      .is("deleted_at", null)
      .neq("status", "Cancelado")
      .neq("id", appointmentId)
      .lt("start_time", newEndTime)
      .gt("end_time", effectiveStartTime)
      .limit(1);

    if (conflicts && conflicts.length > 0) {
      return NextResponse.json(
        { error: "appointment_conflict", details: "colaborador já possui agendamento neste horário" },
        { status: 409 }
      );
    }
  }

  // 11. Montar updateData
  const updateData: Record<string, string | null> = {};
  if (payload.start_time !== undefined) updateData.start_time = payload.start_time;
  if (payload.employee_id !== undefined) updateData.employee_id = nextEmployeeId;
  if (payload.service_id !== undefined) updateData.service_id = nextServiceId;
  if (payload.status !== undefined) updateData.status = payload.status;
  if (payload.notes !== undefined) updateData.notes = payload.notes;
  if (newEndTime !== undefined) updateData.end_time = newEndTime;

  // 12. UPDATE
  try {
    const { data: updated, error: updateError } = await adminClient
      .from("appointments")
      .update(updateData)
      .eq("id", appointmentId)
      .eq("salon_id", profile.salon_id)
      .is("deleted_at", null)
      .select("id, start_time, end_time, employee_id, status, notes, updated_at")
      .maybeSingle<UpdatedAppointmentRow>();

    if (updateError) throw updateError;
    if (!updated) {
      return NextResponse.json({ error: "not_found" }, { status: 404 });
    }

    const response: UpdatedAppointment = {
      id: updated.id,
      start_time: updated.start_time,
      end_time: updated.end_time,
      employee_id: updated.employee_id,
      status: updated.status as AppointmentStatus,
      notes: updated.notes,
      updated_at: updated.updated_at,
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
      { error: "validation_error", details: "id de agendamento inválido" },
      { status: 400 }
    );
  }
  const appointmentId = parsedParams.data.id;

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
    .maybeSingle<DeleteProfileRow>();
  if (profileError || !profile || !profile.is_active) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  if (profile.role !== "admin") {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  try {
    const { data: deletedAppointment, error: deleteError } = await adminClient
      .from("appointments")
      .update({ deleted_at: new Date().toISOString() })
      .eq("id", appointmentId)
      .eq("salon_id", profile.salon_id)
      .is("deleted_at", null)
      .select("id")
      .maybeSingle<DeletedAppointmentRow>();

    if (deleteError) {
      throw deleteError;
    }
    if (!deletedAppointment) {
      return NextResponse.json({ error: "not_found" }, { status: 404 });
    }

    const response: DeleteAppointmentResponse = {
      message: "Agendamento deletado com sucesso",
    };

    return NextResponse.json(response, { status: 200 });
  } catch {
    return NextResponse.json({ error: "internal_error" }, { status: 500 });
  }
}
