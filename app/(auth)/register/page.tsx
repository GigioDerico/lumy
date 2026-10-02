import type { Metadata } from "next";

import { RegisterForm } from "@/features/auth/components/register-form";

export const metadata: Metadata = {
  title: "Criar Conta | Lumy",
  description: "Crie sua conta para administrar seu estabelecimento no Lumy.",
};

export default function RegisterPage() {
  return (
    <section className="w-full max-w-xl space-y-7">
      <header className="space-y-2">
        <p className="text-xs font-semibold tracking-[0.08em] text-muted-foreground uppercase">
          Crie sua conta
        </p>
        <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">Cadastro do estabelecimento</h1>
        <p className="text-sm text-muted-foreground">
          Preencha seus dados e comece a operar sua unidade no Lumy.
        </p>
      </header>

      <RegisterForm />
    </section>
  );
}
