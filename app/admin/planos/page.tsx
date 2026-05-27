import { listPlansForAdmin } from "@/features/admin/server/list-plans";
import { PlanTable } from "@/features/admin/components/plan-table";

export const dynamic = "force-dynamic";

export default async function AdminPlanosPage() {
  const plans = await listPlansForAdmin();
  return (
    <section>
      <header className="mb-6">
        <h1 className="text-2xl font-semibold text-[#6F2D5C]">Planos</h1>
        <p className="text-sm text-black/60">
          Planos pré-configurados — módulos por plano.
        </p>
      </header>
      <PlanTable plans={plans} />
    </section>
  );
}
