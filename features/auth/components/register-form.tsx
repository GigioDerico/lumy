"use client";

import Link from "next/link";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/shared/password-input";

import { register } from "../actions/register";
import { rethrowNextNavigationError } from "../lib/rethrow-next-navigation-error";
import { RegisterSchema, type RegisterInput } from "../schemas/register.schema";
import { registerErrorMessages } from "../types";

export function RegisterForm() {
  const form = useForm<RegisterInput>({
    resolver: zodResolver(RegisterSchema),
    defaultValues: {
      name: "",
      email: "",
      password: "",
      confirm_password: "",
      salon_name: "",
    },
  });

  const onSubmit = form.handleSubmit(async (values) => {
    form.clearErrors("root");

    try {
      const result = await register(values);

      if (result?.success === false) {
        if (result.error === "INVALID_PASSWORD_STRENGTH") {
          form.setError("password", {
            type: "server",
            message: registerErrorMessages.INVALID_PASSWORD_STRENGTH,
          });
          return;
        }

        form.setError("root", {
          type: "server",
          message: registerErrorMessages[result.error],
        });
      }
    } catch (error) {
      rethrowNextNavigationError(error);

      form.setError("root", {
        type: "server",
        message: registerErrorMessages.SERVER_ERROR,
      });
    }
  });

  return (
    <form onSubmit={onSubmit} className="w-full space-y-5" noValidate>
      <div className="space-y-2.5">
        <label htmlFor="name" className="text-sm font-medium text-foreground">
          Seu nome
        </label>
        <Input
          id="name"
          type="text"
          autoComplete="name"
          placeholder="Maria da Silva"
          aria-invalid={Boolean(form.formState.errors.name)}
          {...form.register("name")}
        />
        {form.formState.errors.name?.message ? (
          <p className="text-[13px] text-destructive">{form.formState.errors.name.message}</p>
        ) : null}
      </div>

      <div className="space-y-2.5">
        <label htmlFor="salon_name" className="text-sm font-medium text-foreground">
          Nome do estabelecimento
        </label>
        <Input
          id="salon_name"
          type="text"
          autoComplete="organization"
          placeholder="Estabelecimento Nova"
          aria-invalid={Boolean(form.formState.errors.salon_name)}
          {...form.register("salon_name")}
        />
        {form.formState.errors.salon_name?.message ? (
          <p className="text-[13px] text-destructive">{form.formState.errors.salon_name.message}</p>
        ) : null}
      </div>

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

      <div className="grid gap-5 sm:grid-cols-2">
        <div className="space-y-2.5">
          <label htmlFor="password" className="text-sm font-medium text-foreground">
            Senha
          </label>
          <PasswordInput
            id="password"
            autoComplete="new-password"
            placeholder="Senha forte"
            aria-invalid={Boolean(form.formState.errors.password)}
            {...form.register("password")}
          />
          {form.formState.errors.password?.message ? (
            <p className="text-[13px] text-destructive">{form.formState.errors.password.message}</p>
          ) : null}
        </div>

        <div className="space-y-2.5">
          <label htmlFor="confirm_password" className="text-sm font-medium text-foreground">
            Confirmar senha
          </label>
          <PasswordInput
            id="confirm_password"
            autoComplete="new-password"
            placeholder="Repita a senha"
            aria-invalid={Boolean(form.formState.errors.confirm_password)}
            {...form.register("confirm_password")}
          />
          {form.formState.errors.confirm_password?.message ? (
            <p className="text-[13px] text-destructive">
              {form.formState.errors.confirm_password.message}
            </p>
          ) : null}
        </div>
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
        {form.formState.isSubmitting ? "Criando conta..." : "Criar conta"}
      </Button>

      <p className="text-center text-sm text-muted-foreground">
        Já tem uma conta?{" "}
        <Link href="/login" className="font-semibold text-primary hover:underline">
          Entrar
        </Link>
      </p>
    </form>
  );
}
