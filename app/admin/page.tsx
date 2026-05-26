import { listSalonsForAdmin } from "@/features/admin/server/list-salons";
import { SalonTable } from "@/features/admin/components/salon-table";

export const dynamic = "force-dynamic";

export default async function AdminHomePage() {
  const rows = await listSalonsForAdmin();
  return (
    <section>
      <header className="mb-6 flex items-baseline justify-between">
        <h1 className="text-2xl font-semibold text-[#6F2D5C]">Empresas</h1>
        <span className="text-sm text-black/60">{rows.length} cadastrada(s)</span>
      </header>
      <SalonTable rows={rows} />
    </section>
  );
}
