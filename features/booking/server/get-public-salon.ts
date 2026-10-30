import { createServiceRoleClient } from "@/lib/supabase/server";
import type { PublicSalonResponse } from "../types";

export async function getPublicSalon(salonId: string): Promise<PublicSalonResponse | null> {
  const supabase = createServiceRoleClient();
  const { data, error } = await supabase.rpc("public_get_salon", { p_salon: salonId });
  if (error || !data) return null;

  const { data: services, error: servicesError } = await supabase
    .from("services")
    .select("public_id, name, price, promotional_price, duration_minutes, description, category_id")
    .eq("salon_id", salonId)
    .eq("active", true)
    .is("deleted_at", null)
    .order("name");

  const { data: professionalProfiles, error: professionalProfilesError } = await supabase
    .from("profiles")
    .select("user_id")
    .eq("salon_id", salonId)
    .eq("role", "professional")
    .eq("is_active", true)
    .is("deleted_at", null);

  if (professionalProfilesError) return null;

  const professionalUserIds = (professionalProfiles ?? []).map((profile) => profile.user_id);
  const { data: professionals, error: professionalsError } = professionalUserIds.length
    ? await supabase
    .from("employees")
    .select("public_id, name, avatar_url")
    .eq("salon_id", salonId)
    .in("user_id", professionalUserIds)
    .is("deleted_at", null)
        .order("name")
    : { data: [] as Array<{ public_id: number; name: string; avatar_url: string | null }>, error: null };

  if (servicesError || professionalsError) return null;

  const categoryIds = Array.from(
    new Set((services ?? []).map((service) => service.category_id).filter((id): id is string => Boolean(id))),
  );
  const { data: categories, error: categoriesError } = categoryIds.length
    ? await supabase
        .from("categories")
        .select("id, name")
        .eq("salon_id", salonId)
        .in("id", categoryIds)
    : { data: [] as Array<{ id: string; name: string }>, error: null };

  if (categoriesError) return null;

  const categoryNames = new Map((categories ?? []).map((category) => [category.id, category.name]));
  const publicSalon = data as PublicSalonResponse;

  return {
    ...publicSalon,
    services: (services ?? []).map((service) => ({
      public_id: service.public_id,
      name: service.name,
      price: Number(service.price) / 100,
      promotional_price: service.promotional_price == null ? null : Number(service.promotional_price) / 100,
      duration_minutes: service.duration_minutes,
      description: service.description,
      category: service.category_id ? categoryNames.get(service.category_id) ?? null : null,
    })),
    professionals: (professionals ?? []).map((professional) => ({
      public_id: professional.public_id,
      name: professional.name,
      avatar_url: professional.avatar_url,
    })),
  };
}
