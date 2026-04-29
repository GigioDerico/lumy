import { redirect } from "next/navigation";

import { MobileHeader } from "@/components/mobile/mobile-header";
import { getMobileSession } from "@/lib/mobile/auth";
import { createServiceRoleClient } from "@/lib/supabase/server";

import { NovaComandaForm } from "./_components/nova-comanda-form";

type CustomerRow = {
  id: string;
  name: string;
  phone: string | null;
};

type ServiceRow = {
  public_id: number;
  name: string;
  price: number;
};

export default async function MobileNovaComandaPage() {
  const session = await getMobileSession();
  if (!session) redirect("/mobile/login");

  const admin = createServiceRoleClient();

  const [{ data: customers }, { data: services }] = await Promise.all([
    admin
      .from("customers")
      .select("id, name, phone")
      .eq("salon_id", session.salonId)
      .is("deleted_at", null)
      .order("name", { ascending: true })
      .limit(200)
      .returns<CustomerRow[]>(),
    admin
      .from("services")
      .select("public_id, name, price")
      .eq("salon_id", session.salonId)
      .eq("active", true)
      .is("deleted_at", null)
      .order("name", { ascending: true })
      .returns<ServiceRow[]>(),
  ]);

  return (
    <div>
      <MobileHeader title="Nova Comanda" backHref="/mobile/comandas" />

      <div className="space-y-4 px-4 pb-4">
        <NovaComandaForm
          customers={customers ?? []}
          services={(services ?? []).map((service) => ({
            id: Number(service.public_id),
            name: service.name,
            priceCents: Number(service.price),
          }))}
          employeePublicId={session.employee?.publicId ?? null}
        />
      </div>
    </div>
  );
}
