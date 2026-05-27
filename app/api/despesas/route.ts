import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { createServerClient, createServiceRoleClient } from "@/lib/supabase/server";

const ALLOWED_ROLES = ["admin", "receptionist"] as const;

const CATEGORIES = [
  "Despesa Fixa", "Estoque", "Folha de Pagamento", "Marketing", "Manutenção", "Serviços",
] as const;

const CreateDespesaSchema = z.object({
  description: z.string().min(1, "Descrição obrigatória"),
  category: z.enum(CATEGORIES),
  amount: z.number().int().positive("Valor deve ser positivo (centavos)"),
  dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida (YYYY-MM-DD)"),
  notes: z.string().optional(),
});

const ListDespesasSchema = z.object({
  status: z.enum(["all", "pago", "pendente", "vencida"]).optional().default("all"),
  page: z.coerce.number().int().min(1).optional().default(1),
  pageSize: z.coerce.number().int().min(1).max(100).optional().default(20),
});

async function getAuthenticatedProfile() {
  const supabase = await createServerClient();
  const { data: { user }, error: sessionError } = await supabase.auth.getUser();
  if (sessionError || !user) return { unauthorized: true as const };

  const adminClient = createServiceRoleClient();
  const { data: profile, error: profileError } = await adminClient
    .from("profiles")
    .select("role, salon_id, user_id")
    .eq("user_id", user.id)
    .maybeSingle<{ role: string; salon_id: string; user_id: string }>();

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
  const parsed = ListDespesasSchema.safeParse({
    status: searchParams.get("status") ?? undefined,
    page: searchParams.get("page") ?? undefined,
    pageSize: searchParams.get("pageSize") ?? undefined,
  });
  if (!parsed.success) {
    return NextResponse.json({ error: "validation_error" }, { status: 400 });
  }

  const { status, page, pageSize } = parsed.data;
  const offset = (page - 1) * pageSize;
  const today = new Date().toISOString().split("T")[0];
  const adminClient = createServiceRoleClient();

  type DespesaRow = {
    id: string;
    public_id: number;
    description: string;
    category: string;
    amount: number;
    due_date: string;
    paid_at: string | null;
    notes: string | null;
    created_at: string;
  };

  let query = adminClient
    .from("expenses")
    .select("id, public_id, description, category, amount, due_date, paid_at, notes, created_at", { count: "exact" })
    .eq("salon_id", auth.profile.salon_id)
    .is("deleted_at", null)
    .order("due_date", { ascending: false })
    .range(offset, offset + pageSize - 1);

  if (status === "pago") {
    query = query.not("paid_at", "is", null);
  } else if (status === "pendente") {
    query = query.is("paid_at", null).gte("due_date", today);
  } else if (status === "vencida") {
    query = query.is("paid_at", null).lt("due_date", today);
  }

  const { data, error, count } = await query.returns<DespesaRow[]>();
  if (error) return NextResponse.json({ error: "internal_error" }, { status: 500 });

  const despesas = (data ?? []).map((d) => ({
    id: d.id,
    publicId: d.public_id,
    dspNumber: `DSP-${String(d.public_id).padStart(3, "0")}`,
    description: d.description,
    category: d.category,
    amount: d.amount,
    dueDate: d.due_date,
    paidAt: d.paid_at,
    notes: d.notes,
    createdAt: d.created_at,
  }));

  return NextResponse.json({ despesas, total: count ?? 0 });
}

export async function POST(request: NextRequest) {
  const auth = await getAuthenticatedProfile();
  if (auth.unauthorized) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (auth.forbidden) return NextResponse.json({ error: "forbidden" }, { status: 403 });

  const body = (await request.json().catch(() => null)) as unknown;
  const parsed = CreateDespesaSchema.safeParse(body ?? {});
  if (!parsed.success) {
    return NextResponse.json(
      { error: "validation_error", details: parsed.error.issues[0]?.message },
      { status: 400 }
    );
  }

  const { description, category, amount, dueDate, notes } = parsed.data;
  const adminClient = createServiceRoleClient();

  const { data, error } = await adminClient
    .from("expenses")
    .insert({
      salon_id: auth.profile.salon_id,
      description,
      category,
      amount,
      due_date: dueDate,
      notes: notes ?? null,
      created_by: auth.profile.user_id,
    })
    .select("id, public_id")
    .single<{ id: string; public_id: number }>();

  if (error || !data) return NextResponse.json({ error: "internal_error" }, { status: 500 });

  return NextResponse.json(
    { id: data.id, publicId: data.public_id, dspNumber: `DSP-${String(data.public_id).padStart(3, "0")}` },
    { status: 201 }
  );
}
