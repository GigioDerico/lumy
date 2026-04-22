import { CustomerDetail } from "@/features/customers";
import { createServerClient, createServiceRoleClient } from "@/lib/supabase/server";

export default async function CustomerDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const supabase = await createServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  let isAdmin = false;
  if (user) {
    const adminClient = createServiceRoleClient();
    const { data: profile } = await adminClient
      .from("profiles")
      .select("role")
      .eq("user_id", user.id)
      .maybeSingle<{ role: string }>();
    isAdmin = profile?.role === "admin";
  }

  return <CustomerDetail customerId={id} isAdmin={isAdmin} />;
}
