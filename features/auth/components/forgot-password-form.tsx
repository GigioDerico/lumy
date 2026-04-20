"use client";

import Link from "next/link";
import { CheckCircle2, MailWarning } from "lucide-react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

import { requestPasswordReset } from "../actions/request-password-reset";
import {
  ForgotPasswordSchema,
  type ForgotPasswordInput,
} from "../schemas/reset-password.schema";
import { passwordResetRequestSuccessMessage } from "../types";

type ForgotPasswordFormProps = {
  initialError?: string;
};

export function ForgotPasswordForm({ initialError }: ForgotPasswordFormProps) {
  const [hasSubmittedSuccessfully, setHasSubmittedSuccessfully] = useState(false);

  const form = useForm<ForgotPasswordInput>({
    resolver: zodResolver(ForgotPasswordSchema),
    defaultValues: {
      email: "",
    },
  });

  const onSubmit = form.handleSubmit(async (values) => {
    form.clearErrors("root");
    setHasSubmittedSuccessfully(false);

    try {
      const result = await requestPasswordReset(values);
      if (result.success) {
        setHasSubmittedSuccessfully(true);
        form.reset({ email: values.email });
        return;
      }

      form.setError("root", {
        type: "server",
        message: "Não foi possível enviar o link agora. Tente novamente.",
      });
    } catch {
      form.setError("root", {
        type: "server",
        message: "Não foi possível enviar o link agora. Tente novamente.",
      });
    }
  });

  return (
    <form onSubmit={onSubmit} className="w-full space-y-5" noValidate>
      {initialError === "link-expired" ? (
        <p
          role="alert"
          className="flex items-center gap-2 rounded-2xl border border-destructive/20 bg-destructive/10 px-4 py-3 text-sm text-destructive"
        >
          <MailWarning className="size-4 shrink-0" />
          Link expirado ou inválido. Solicite um novo link para continuar.
        </p>
      ) : null}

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

      {form.formState.errors.root?.message ? (
        <p
          role="alert"
          className="rounded-2xl border border-destructive/25 bg-destructive/10 px-4 py-3 text-sm text-destructive"
        >
          {form.formState.errors.root.message}
        </p>
      ) : hasSubmittedSuccessfully ? (
        <p className="flex items-start gap-2 rounded-2xl border border-[#16A34A]/20 bg-[#F7EFF3] px-4 py-3 text-sm text-[#16A34A]">
          <CheckCircle2 className="mt-0.5 size-4 shrink-0" />
          {passwordResetRequestSuccessMessage}
        </p>
      ) : null}

      <Button type="submit" className="h-11 w-full" disabled={form.formState.isSubmitting}>
        {form.formState.isSubmitting ? "Enviando..." : "Enviar link de redefinição"}
      </Button>

      <p className="text-center text-sm text-muted-foreground">
        Lembrou da senha?{" "}
        <Link href="/login" className="font-semibold text-primary hover:underline">
          Voltar para login
        </Link>
      </p>
    </form>
  );
}
