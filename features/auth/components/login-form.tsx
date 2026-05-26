"use client";

import Link from "next/link";
import { Smartphone } from "lucide-react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/shared/password-input";

import { signIn } from "../actions/sign-in";
import { rethrowNextNavigationError } from "../lib/rethrow-next-navigation-error";
import { LoginSchema, type LoginInput } from "../schemas/login.schema";
import { errorMessages } from "../types";

type LoginFormProps = {
  redirectTo?: string;
};

export function LoginForm({ redirectTo }: LoginFormProps) {
  const form = useForm<LoginInput>({
    resolver: zodResolver(LoginSchema),
    defaultValues: {
      email: "",
      password: "",
    },
  });

  const onSubmit = form.handleSubmit(async (values) => {
    form.clearErrors("root");

    try {
      const result = await signIn(values, redirectTo);

      if (result?.success === false) {
        form.setError("root", {
          type: "server",
          message: errorMessages[result.error],
        });
      }
    } catch (error) {
      rethrowNextNavigationError(error);

      form.setError("root", {
        type: "server",
        message: errorMessages.SERVER_ERROR,
      });
    }
  });

  return (
    <form onSubmit={onSubmit} className="w-full space-y-6" noValidate>
      <div className="space-y-2.5">
        <label htmlFor="email" className="text-sm font-medium text-foreground">
          E-mail
        </label>
        <Input
          id="email"
          type="email"
          autoComplete="email"
          placeholder="voce@exemplo.com"
          aria-invalid={Boolean(form.formState.errors.email)}
          {...form.register("email")}
        />
        {form.formState.errors.email?.message ? (
          <p className="text-[13px] text-destructive">{form.formState.errors.email.message}</p>
        ) : null}
      </div>

      <div className="space-y-2.5">
        <label htmlFor="password" className="text-sm font-medium text-foreground">
          Senha
        </label>
        <PasswordInput
          id="password"
          autoComplete="current-password"
          placeholder="Sua senha"
          aria-invalid={Boolean(form.formState.errors.password)}
          {...form.register("password")}
        />
        {form.formState.errors.password?.message ? (
          <p className="text-[13px] text-destructive">
            {form.formState.errors.password.message}
          </p>
        ) : null}
        <p className="text-right text-xs">
          <Link href="/forgot-password" className="font-semibold text-primary hover:underline">
            Esqueci minha senha
          </Link>
        </p>
      </div>

      {form.formState.errors.root?.message ? (
        <p
          role="alert"
          className="rounded-2xl border border-destructive/25 bg-destructive/10 px-4 py-3 text-sm text-destructive"
        >
          {form.formState.errors.root.message}
        </p>
      ) : null}

      <Button type="submit" className="h-11 w-full" disabled={form.formState.isSubmitting}>
        {form.formState.isSubmitting ? "Entrando..." : "Entrar"}
      </Button>

      <p className="text-center text-sm text-muted-foreground">
        Ainda não tem conta?{" "}
        <Link href="/register" className="font-semibold text-primary hover:underline">
          Criar conta
        </Link>
      </p>

      <p className="text-center text-sm text-muted-foreground">
        <Link href="/mobile/comandas" className="inline-flex items-center gap-1.5 font-semibold text-primary hover:underline">
          <Smartphone className="size-3.5" />
          Acessar app Comanda
        </Link>
      </p>
    </form>
  );
}
