import { redirect } from "next/navigation";
import { Clock } from "lucide-react";
import type { Metadata } from "next";

import { createServerClient, createServiceRoleClient } from "@/lib/supabase/server";
import { LogoutButton } from "@/features/auth/components/logout-button";

export const metadata: Metadata = {
  title: "Aguardando Aprovação | Lumy",
};

export default async function AguardandoAprovacaoPage() {
  const supabase = await createServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const admin = createServiceRoleClient();

  const { data: profile } = await admin
    .from("profiles")
    .select("name, salon_id")
    .eq("user_id", user.id)
    .maybeSingle<{ name: string; salon_id: string }>();

  if (!profile?.salon_id) {
    redirect("/login");
  }

  const { data: salon } = await admin
    .from("salons")
    .select("name, status")
    .eq("id", profile.salon_id)
    .maybeSingle<{ name: string; status: string }>();

  // Se já aprovado, mandar para o dashboard
  if (salon?.status === "active") {
    redirect("/dashboard");
  }

  return (
    <div className="flex flex-col items-center gap-6 text-center">
      <div className="flex size-16 items-center justify-center rounded-full bg-primary/10">
        <Clock className="size-8 text-primary" />
      </div>

      <div className="space-y-2">
        <h1 className="text-2xl font-semibold tracking-tight">Cadastro enviado com sucesso!</h1>
        <p className="text-sm text-muted-foreground">
          Sua conta está aguardando aprovação. Você receberá um e-mail assim que nossa equipe liberar o acesso.
        </p>
      </div>

      <div className="w-full rounded-2xl border border-border/60 bg-muted/40 px-4 py-3 text-left text-sm">
        <p className="font-medium">{salon?.name}</p>
        <p className="text-muted-foreground">{user.email}</p>
      </div>

      <LogoutButton className="mt-2" />
    </div>
  );
}
