import type { Metadata } from "next";

import { LoginForm } from "@/features/auth/components/login-form";

export const metadata: Metadata = {
  title: "Login | Lumy",
  description: "Acesse sua conta do Lumy.",
};

type LoginPageProps = {
  searchParams: Promise<{
    redirectTo?: string;
  }>;
};

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const { redirectTo } = await searchParams;

  return (
    <section className="w-full max-w-md space-y-7">
      <header className="space-y-2">
        <p className="text-xs font-semibold tracking-[0.08em] text-muted-foreground uppercase">
          Acesso à plataforma
        </p>
        <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">Entrar</h1>
        <p className="text-sm text-muted-foreground">
          Use seu e-mail e senha para acessar o painel.
        </p>
      </header>

      <LoginForm redirectTo={redirectTo} />
    </section>
  );
}
