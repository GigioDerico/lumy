import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { ResetPasswordForm } from "@/features/auth/components/reset-password-form";
import { createServerClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Criar Nova Senha | Lumy",
  description: "Defina uma nova senha para sua conta Lumy.",
};

export default async function ResetPasswordPage() {
  const supabase = await createServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/forgot-password?error=link-expired");
  }

  return (
    <section className="w-full max-w-md space-y-7">
      <header className="space-y-2">
        <p className="text-xs font-semibold tracking-[0.08em] text-muted-foreground uppercase">
          Recuperação de acesso
        </p>
        <h1 className="text-3xl font-semibold tracking-tight">Criar nova senha</h1>
        <p className="text-sm text-muted-foreground">
          Defina sua nova senha para voltar ao painel com segurança.
        </p>
      </header>

      <ResetPasswordForm />
    </section>
  );
}
