"use client";

import { useState, useTransition, type FormEvent } from "react";
import { Eye, EyeOff, Smartphone } from "lucide-react";

import { signIn } from "@/features/auth/actions/sign-in";
import type { LoginInput } from "@/features/auth/schemas/login.schema";

const errorMessages: Record<string, string> = {
  INVALID_CREDENTIALS: "Dados inválidos.",
  UNAUTHORIZED: "E-mail ou senha incorretos.",
  USER_NOT_FOUND: "Usuária não encontrada.",
  USER_INACTIVE: "Conta desativada. Fale com o administrador.",
  SERVER_ERROR: "Erro interno. Tente novamente.",
};

export default function MobileLoginPage() {
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    const formData = new FormData(event.currentTarget);
    const input: LoginInput = {
      email: String(formData.get("email") ?? "").trim(),
      password: String(formData.get("password") ?? ""),
    };

    startTransition(async () => {
      const result = await signIn(input, "/mobile/comandas");
      if (!result.success) {
        setError(errorMessages[result.error] ?? "Erro ao entrar.");
      }
    });
  }

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-[380px] flex-col justify-center">
      <div className="mb-10">
        <span className="block text-3xl font-bold tracking-tight text-[#6F2D5C]">lumy</span>
        <span className="mt-3 inline-flex min-h-8 items-center gap-2 rounded-full border border-[#E7E1DC] bg-white px-3 text-xs font-semibold text-[#6F2D5C] shadow-sm">
          <Smartphone className="size-4" aria-hidden="true" />
          Comanda Mobile
        </span>
      </div>

      <div className="mb-8 space-y-2">
        <h1 className="max-w-[18rem] text-2xl font-semibold leading-tight text-[#1F2937]">
          Acesso da equipe pelo celular
        </h1>
        <p className="max-w-[20rem] text-sm leading-5 text-[#667085]">
          Entre para abrir, acompanhar e finalizar comandas durante o atendimento.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <label htmlFor="email" className="block text-sm font-medium text-[#1F2937]">
            E-mail
          </label>
          <input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            required
            className="flex h-12 w-full rounded-xl border border-[#E7E1DC] bg-white px-4 text-sm text-[#1F2937] placeholder:text-[#667085] focus:border-[#6F2D5C] focus:outline-none focus:ring-2 focus:ring-[#6F2D5C]/25"
            placeholder="seu@email.com"
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="password" className="block text-sm font-medium text-[#1F2937]">
            Senha
          </label>
          <div className="relative">
            <input
              id="password"
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              required
              className="flex h-12 w-full rounded-xl border border-[#E7E1DC] bg-white px-4 pr-10 text-sm text-[#1F2937] placeholder:text-[#667085] focus:border-[#6F2D5C] focus:outline-none focus:ring-2 focus:ring-[#6F2D5C]/25"
              placeholder="••••••••"
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute right-1 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-xl text-[#667085] hover:text-[#1F2937]"
              aria-label={showPassword ? "Ocultar senha" : "Mostrar senha"}
            >
              {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
            </button>
          </div>
        </div>

        {error ? (
          <p className="rounded-xl bg-red-50 px-4 py-2.5 text-sm text-red-700">{error}</p>
        ) : null}

        <button
          type="submit"
          disabled={isPending}
          className="flex h-12 w-full items-center justify-center rounded-xl bg-[#6F2D5C] text-sm font-semibold text-white disabled:opacity-60"
        >
          {isPending ? "Entrando..." : "Entrar no app"}
        </button>
      </form>
    </div>
  );
}
