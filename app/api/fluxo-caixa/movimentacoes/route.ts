// app/api/fluxo-caixa/movimentacoes/route.ts
import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { createServerClient, createServiceRoleClient } from "@/lib/supabase/server";

const ALLOWED_ROLES = ["admin", "receptionist"] as const;

const CATEGORIAS = ["Receita", "Despesa Fixa", "Estoque", "Folha de Pagamento", "Marketing", "Manutenção", "Serviços"] as const;

const MovQuerySchema = z.object({
  start:     z.string().datetime(),
  end:       z.string().datetime(),
  tipo:      z.enum(["entrada", "saida"]).optional(),
  categoria: z.enum(CATEGORIAS).optional(),
  page:      z.coerce.number().int().min(1).optional().default(1),
  pageSize:  z.coerce.number().int().min(1).max(100).optional().default(20),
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

export async function GET(request: NextRequest) {
  const auth = await getAuthenticatedProfile();
  if (auth.unauthorized) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (auth.forbidden)    return NextResponse.json({ error: "forbidden" },    { status: 403 });

  const { searchParams } = new URL(request.url);
  const parsed = MovQuerySchema.safeParse({
    start:     searchParams.get("start"),
    end:       searchParams.get("end"),
    tipo:      searchParams.get("tipo") ?? undefined,
    categoria: searchParams.get("categoria") ?? undefined,
    page:      searchParams.get("page") ?? undefined,
    pageSize:  searchParams.get("pageSize") ?? undefined,
  });
  if (!parsed.success) {
    return NextResponse.json({ error: "validation_error" }, { status: 400 });
  }

  const { start, end, tipo, categoria, page, pageSize } = parsed.data;
  const adminClient = createServiceRoleClient();
  const { data, error } = await adminClient.rpc("get_movimentacoes", {
    p_salon_id:  auth.profile.salon_id,
    p_start:     start,
    p_end:       end,
    p_tipo:      tipo ?? null,
    p_categoria: categoria ?? null,
    p_page:      page,
    p_page_size: pageSize,
  });

  if (error) return NextResponse.json({ error: "internal_error" }, { status: 500 });

  return NextResponse.json(data);
}
