import { notFound } from "next/navigation";
import Link from "next/link";

import { getSalonDetailForAdmin } from "@/features/admin/server/get-salon-detail";
import { listModules } from "@/features/admin/server/list-modules";
import { ModuleToggleList } from "@/features/admin/components/module-toggle-list";

export const dynamic = "force-dynamic";

export default async function AdminSalonDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const [detail, modules] = await Promise.all([
    getSalonDetailForAdmin(id),
    listModules(),
  ]);

  if (!detail) notFound();

  return (
    <section>
      <div className="mb-6">
        <Link href="/admin" className="text-sm text-[#6F2D5C]">
          ← Empresas
        </Link>
      </div>
      <header className="mb-6">
        <h1 className="text-2xl font-semibold text-[#6F2D5C]">{detail.name}</h1>
        <p className="text-sm text-black/60">
          Cadastrada em {new Date(detail.created_at).toLocaleDateString("pt-BR")} ·{" "}
          {detail.user_count} usuário(s)
        </p>
      </header>
      <h2 className="mb-2 text-lg font-semibold">Módulos</h2>
      <ModuleToggleList
        salonId={detail.id}
        modules={modules}
        overrides={detail.overrides}
      />
    </section>
  );
}
