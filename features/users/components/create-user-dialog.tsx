"use client";

import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { UserPlus } from "lucide-react";
import { useForm } from "react-hook-form";
import { useQueryClient } from "@tanstack/react-query";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";

import { maskPhone } from "@/lib/format-phone";

import { createUser } from "../actions/create-user";
import { CreateUserSchema, type CreateUserFormValues } from "../schemas/create-user.schema";

const roleLabels: Record<string, string> = {
  admin: "Administrador",
  professional: "Profissional",
  receptionist: "Recepcionista",
};

const createUserErrorMessages: Record<string, string> = {
  EMAIL_ALREADY_EXISTS: "Este e-mail já está cadastrado neste studio.",
  INVITE_FAILED: "Não foi possível enviar o convite. Tente novamente.",
  UNAUTHORIZED: "Você não tem permissão para convidar usuários.",
  VALIDATION_ERROR: "Verifique os dados e tente novamente.",
  SERVER_ERROR: "Erro interno. Tente novamente.",
};

type CreateUserDialogProps = {
  triggerLabel?: string;
  title?: string;
  description?: string;
};

export function CreateUserDialog({
  triggerLabel = "Convidar usuário",
  title = "Convidar usuário",
  description = "O usuário receberá um e-mail com link de acesso válido por 24 horas.",
}: CreateUserDialogProps = {}) {
  const [isOpen, setIsOpen] = useState(false);
  const queryClient = useQueryClient();

  const form = useForm<CreateUserFormValues>({
    resolver: zodResolver(CreateUserSchema),
    defaultValues: { name: "", email: "", phone: "", role: "professional", commission_rate: 0 },
  });

  const role = form.watch("role");

  const onSubmit = form.handleSubmit(async (values) => {
    form.clearErrors("root");

    const result = await createUser(values);

    if (!result.success) {
      form.setError("root", {
        type: "server",
        message: createUserErrorMessages[result.error] ?? createUserErrorMessages.SERVER_ERROR,
      });
      return;
    }

    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["users"] }),
      queryClient.invalidateQueries({ queryKey: ["employees"] }),
    ]);
    form.reset();
    setIsOpen(false);
  });

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <button
          type="button"
          className="inline-flex h-11 items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
        >
          <UserPlus className="size-4" />
          {triggerLabel}
        </button>
      </DialogTrigger>

      <DialogContent className="max-w-full sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>

        <form onSubmit={onSubmit} className="space-y-4" noValidate>
          <div className="space-y-2">
            <label htmlFor="invite-name" className="text-sm font-medium">
              Nome
            </label>
            <Input
              id="invite-name"
              placeholder="Nome completo"
              autoComplete="off"
              {...form.register("name")}
            />
            {form.formState.errors.name && (
              <p className="text-xs text-destructive">{form.formState.errors.name.message}</p>
            )}
          </div>

          <div className="space-y-2">
            <label htmlFor="invite-email" className="text-sm font-medium">
              E-mail
            </label>
            <Input
              id="invite-email"
              type="email"
              placeholder="email@studio.com"
              autoComplete="off"
              {...form.register("email")}
            />
            {form.formState.errors.email && (
              <p className="text-xs text-destructive">{form.formState.errors.email.message}</p>
            )}
          </div>

          <div className="space-y-2">
            <label htmlFor="invite-role" className="text-sm font-medium">
              Função
            </label>
            <select
              id="invite-role"
              className="h-11 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40"
              {...form.register("role")}
            >
              {Object.entries(roleLabels).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
            {form.formState.errors.role && (
              <p className="text-xs text-destructive">{form.formState.errors.role.message}</p>
            )}
          </div>

          <div className="space-y-2">
            <label htmlFor="invite-phone" className="text-sm font-medium">
              Telefone
            </label>
            <Input
              id="invite-phone"
              type="tel"
              inputMode="tel"
              placeholder="(11) 99999-8888"
              autoComplete="tel"
              {...form.register("phone")}
              onChange={(e) =>
                form.setValue("phone", maskPhone(e.target.value), { shouldValidate: true })
              }
            />
            {form.formState.errors.phone && (
              <p className="text-xs text-destructive">{form.formState.errors.phone.message}</p>
            )}
          </div>

          {role === "professional" && (
            <div className="space-y-2">
              <label htmlFor="invite-commission" className="text-sm font-medium">
                Comissão padrão (%)
              </label>
              <Input
                id="invite-commission"
                type="number"
                inputMode="decimal"
                min={0}
                max={100}
                step={0.01}
                placeholder="0"
                {...form.register("commission_rate", {
                  setValueAs: (value) => {
                    if (value === "" || value === null || value === undefined) return undefined;
                    const parsed = Number(value);
                    return Number.isNaN(parsed) ? undefined : parsed;
                  },
                })}
              />
              {form.formState.errors.commission_rate && (
                <p className="text-xs text-destructive">
                  {form.formState.errors.commission_rate.message}
                </p>
              )}
              <p className="text-xs text-muted-foreground">
                Percentual aplicado a todos os serviços executados pelo profissional.
              </p>
            </div>
          )}

          {form.formState.errors.root && (
            <p className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
              {form.formState.errors.root.message}
            </p>
          )}

          <div className="flex justify-end gap-3 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                form.reset();
                setIsOpen(false);
              }}
            >
              Cancelar
            </Button>
            <Button type="submit" disabled={form.formState.isSubmitting}>
              {form.formState.isSubmitting ? "Enviando..." : "Enviar convite"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
