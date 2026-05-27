"use client";

import { AssinaturaCard } from "./assinatura-card";
import { DadosPessoaisCard } from "./dados-pessoais-card";
import { SalaoCard } from "./salao-card";
import { SegurancaCard } from "./seguranca-card";

type PerfilPageProps = {
  userId: string;
  name: string;
  email: string;
  avatarUrl: string | null;
  role: "admin" | "professional" | "receptionist";
  salon: {
    name: string;
    createdAt: string;
  } | null;
};

export function PerfilPage({ userId, name, email, avatarUrl, role, salon }: PerfilPageProps) {
  return (
    <section className="mx-auto w-full max-w-2xl space-y-4 md:space-y-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">Perfil</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Gerencie seus dados de conta e acesso.
        </p>
      </header>

      <DadosPessoaisCard
        userId={userId}
        name={name}
        email={email}
        avatarUrl={avatarUrl}
      />

      <SegurancaCard />

      {role === "admin" && salon ? (
        <SalaoCard salonName={salon.name} salonCreatedAt={salon.createdAt} />
      ) : null}

      <AssinaturaCard salonCreatedAt={salon?.createdAt ?? new Date().toISOString()} />
    </section>
  );
}
