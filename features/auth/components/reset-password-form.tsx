"use client";

import Link from "next/link";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

import { confirmPasswordReset } from "../actions/confirm-password-reset";
import { rethrowNextNavigationError } from "../lib/rethrow-next-navigation-error";
import {
  ResetPasswordSchema,
  type ResetPasswordInput,
} from "../schemas/reset-password.schema";
import { resetPasswordErrorMessages } from "../types";

export function ResetPasswordForm() {
  const form = useForm<ResetPasswordInput>({
    resolver: zodResolver(ResetPasswordSchema),
    defaultValues: {
      new_password: "",
      confirm_password: "",
    },
  });

  const onSubmit = form.handleSubmit(async (values) => {
    form.clearErrors("root");

    try {
      const result = await confirmPasswordReset(values);
      if (result?.success === false) {
        const errorCode = result.error;

        if (errorCode === "VALIDATION_ERROR") {
          form.setError("root", {
            type: "server",
            message: resetPasswordErrorMessages.VALIDATION_ERROR,
          });
          return;
        }

        form.setError("root", {
          type: "server",
          message: resetPasswordErrorMessages[errorCode],
        });
      }
    } catch (error) {
      rethrowNextNavigationError(error);

      form.setError("root", {
        type: "server",
        message: resetPasswordErrorMessages.SERVER_ERROR,
      });
    }
  });

  const rootMessage = form.formState.errors.root?.message;
  const showRequestNewLink =
    rootMessage === resetPasswordErrorMessages.INVALID_SESSION ||
    rootMessage === resetPasswordErrorMessages.USER_INACTIVE;

  return (
    <form onSubmit={onSubmit} className="w-full space-y-5" noValidate>
      <div className="space-y-2.5">
        <label htmlFor="new_password" className="text-sm font-medium text-foreground">
          Nova senha
        </label>
        <Input
          id="new_password"
          type="password"
          autoComplete="new-password"
          placeholder="Nova senha"
          aria-invalid={Boolean(form.formState.errors.new_password)}
          {...form.register("new_password")}
        />
        {form.formState.errors.new_password?.message ? (
          <p className="text-[13px] text-destructive">
            {form.formState.errors.new_password.message}
          </p>
        ) : null}
      </div>

      <div className="space-y-2.5">
        <label htmlFor="confirm_password" className="text-sm font-medium text-foreground">
          Confirmar senha
        </label>
        <Input
          id="confirm_password"
          type="password"
          autoComplete="new-password"
          placeholder="Repita a nova senha"
          aria-invalid={Boolean(form.formState.errors.confirm_password)}
          {...form.register("confirm_password")}
        />
        {form.formState.errors.confirm_password?.message ? (
          <p className="text-[13px] text-destructive">
            {form.formState.errors.confirm_password.message}
          </p>
        ) : null}
      </div>

      {rootMessage ? (
        <div
          role="alert"
          className="space-y-2 rounded-2xl border border-destructive/25 bg-destructive/10 px-4 py-3 text-sm text-destructive"
        >
          <p>{rootMessage}</p>
          {showRequestNewLink ? (
            <Link href="/forgot-password" className="font-semibold text-destructive underline">
              Solicitar novo link
            </Link>
          ) : null}
        </div>
      ) : null}

      <Button type="submit" className="h-11 w-full" disabled={form.formState.isSubmitting}>
        {form.formState.isSubmitting ? "Atualizando..." : "Atualizar senha"}
      </Button>

      <p className="text-center text-sm text-muted-foreground">
        Voltar para{" "}
        <Link href="/login" className="font-semibold text-primary hover:underline">
          login
        </Link>
      </p>
    </form>
  );
}
