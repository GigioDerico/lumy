"use client";

import Link from "next/link";
import { ShieldCheck } from "lucide-react";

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
    id: string;
    name: string;
    createdAt: string;
    professionalServicePricesVisible: boolean;
  } | null;
  hasPlan: boolean;
  isPlatformAdmin: boolean;
};

export function PerfilPage({ userId, name, email, avatarUrl, role, salon, hasPlan, isPlatformAdmin }: PerfilPageProps) {
  return (
    <section className="mx-auto w-full max-w-2xl space-y-4 md:space-y-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">Perfil</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Gerencie seus dados de conta e acesso.
        </p>
      </header>

      {isPlatformAdmin && (
        <Link
          href="/admin"
          className="flex items-center gap-3 rounded-xl border border-primary/20 bg-primary/5 px-5 py-4 transition-colors hover:bg-primary/10"
        >
          <span className="flex size-9 items-center justify-center rounded-lg bg-primary/10">
            <ShieldCheck className="size-5 text-primary" />
          </span>
          <div>
            <p className="text-sm font-semibold text-primary">Painel Administrativo</p>
            <p className="text-xs text-muted-foreground">Gerenciar salões, planos e configurações da plataforma</p>
          </div>
        </Link>
      )}

      <DadosPessoaisCard
        userId={userId}
        name={name}
        email={email}
        avatarUrl={avatarUrl}
      />

      <SegurancaCard />

      {role === "admin" && salon ? (
        <SalaoCard salonId={salon.id} salonName={salon.name} salonCreatedAt={salon.createdAt} professionalServicePricesVisible={salon.professionalServicePricesVisible} />
      ) : null}

      {role === "admin" && hasPlan && (
        <AssinaturaCard salonCreatedAt={salon?.createdAt ?? new Date().toISOString()} />
      )}
    </section>
  );
}
