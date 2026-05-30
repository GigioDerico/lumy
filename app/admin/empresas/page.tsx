import Link from "next/link";
import { listSalonsForAdmin } from "@/features/admin/server/list-salons";
import { listPlansForAdmin } from "@/features/admin/server/list-plans";
import { SalonTable } from "@/features/admin/components/salon-table";

export const dynamic = "force-dynamic";

export default async function AdminEmpresasPage() {
  const [rows, plans] = await Promise.all([
    listSalonsForAdmin(),
    listPlansForAdmin(),
  ]);

  return (
    <section>
      <header className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-[#6F2D5C]">Empresas</h1>
          <span className="text-sm text-black/60">{rows.length} cadastrada(s)</span>
        </div>
        <Link
          href="/admin/empresas/nova"
          className="inline-flex min-h-11 items-center rounded-md bg-[#6F2D5C] px-4 py-3 text-sm font-medium text-white hover:bg-[#5a2449]"
        >
          + Nova empresa
        </Link>
      </header>
      <SalonTable rows={rows} plans={plans.map((p) => ({ id: p.id, name: p.name }))} />
    </section>
  );
}
