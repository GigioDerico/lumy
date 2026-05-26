"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { UserPlus } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import { useCreateEmployee } from "../hooks/use-create-employee";

const schema = z.object({
  name: z.string().min(3, "Nome deve ter ao menos 3 caracteres").max(255),
  email: z.string().email("E-mail inválido").optional().or(z.literal("")),
  phone: z
    .string()
    .regex(/^\(?[1-9]{2}\)?\s?[2-9]\d{3,4}-?\d{4}$/, "Telefone inválido")
    .optional()
    .or(z.literal("")),
  user_id: z.number().int("ID do Usuário deve ser inteiro").min(1, "ID do Usuário inválido").optional(),
  commission_rate: z.number().min(0).max(100),
});

type FormValues = z.infer<typeof schema>;

function getCreateEmployeeErrorMessage(errorCode?: string): string {
  switch (errorCode) {
    case "duplicate_email":
      return "Este e-mail já está cadastrado para um colaborador deste salão.";
    case "duplicate_user":
      return "Este ID de usuário já está vinculado a outro colaborador.";
    case "user_not_found":
      return "ID do Usuário não encontrado.";
    case "validation_error":
      return "Dados inválidos. Revise os campos e tente novamente.";
    case "forbidden":
      return "Apenas administradores podem criar colaboradores.";
    case "unauthorized":
      return "Faça login novamente para continuar.";
    default:
      return "Não foi possível criar o colaborador.";
  }
}

export function NewEmployeeDialog() {
  const [open, setOpen] = useState(false);
  const { mutate, isPending } = useCreateEmployee();

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: "",
      email: "",
      phone: "",
      user_id: undefined,
      commission_rate: 0,
    },
  });

  function onSubmit(values: FormValues) {
    mutate(
      {
        name: values.name.trim(),
        email: values.email || undefined,
        phone: values.phone || undefined,
        user_id: values.user_id,
        commission_rate: values.commission_rate,
      },
      {
        onSuccess: () => {
          reset();
          setOpen(false);
        },
        onError: (error) => {
          setError("root", {
            message: getCreateEmployeeErrorMessage(error instanceof Error ? error.message : undefined),
          });
        },
      }
    );
  }

  function handleClose() {
    reset();
    setOpen(false);
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" className="bg-primary text-primary-foreground hover:bg-primary/90">
          <UserPlus className="size-4" />
          Novo Colaborador
        </Button>
      </DialogTrigger>

      <DialogContent className="sm:max-w-md font-sans border-border">
        <DialogHeader>
          <DialogTitle>Novo Colaborador</DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4 py-2">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="employee-name">Nome *</Label>
            <Input id="employee-name" placeholder="Nome completo" {...register("name")} />
            {errors.name && <p className="text-xs text-destructive">{errors.name.message}</p>}
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="employee-email">E-mail</Label>
            <Input
              id="employee-email"
              type="email"
              placeholder="email@exemplo.com"
              {...register("email")}
            />
            {errors.email && <p className="text-xs text-destructive">{errors.email.message}</p>}
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="employee-phone">Telefone</Label>
            <Input id="employee-phone" placeholder="(11) 99999-8888" {...register("phone")} />
            {errors.phone && <p className="text-xs text-destructive">{errors.phone.message}</p>}
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="employee-user-id">ID do Usuário (opcional)</Label>
            <Input
              id="employee-user-id"
              type="number"
              inputMode="numeric"
              min={1}
              step={1}
              placeholder="Ex.: 5"
              {...register("user_id", {
                setValueAs: (value) => {
                  if (value === "" || value === null || value === undefined) return undefined;
                  const parsed = Number(value);
                  return Number.isNaN(parsed) ? undefined : parsed;
                },
              })}
            />
            {errors.user_id && <p className="text-xs text-destructive">{errors.user_id.message}</p>}
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="employee-commission">Comissão padrão (%)</Label>
            <Input
              id="employee-commission"
              type="number"
              inputMode="decimal"
              min={0}
              max={100}
              step={0.01}
              placeholder="0"
              {...register("commission_rate", { valueAsNumber: true })}
            />
            {errors.commission_rate && <p className="text-xs text-destructive">{errors.commission_rate.message}</p>}
            <p className="text-xs text-muted-foreground">Percentual aplicado a todos os serviços executados pelo colaborador.</p>
          </div>

          {errors.root?.message && <p className="text-xs text-destructive">{errors.root.message}</p>}

          <DialogFooter>
            <Button type="button" variant="ghost" size="sm" onClick={handleClose} disabled={isPending}>
              Cancelar
            </Button>
            <Button type="submit" size="sm" disabled={isPending}>
              {isPending ? "Salvando..." : "Criar colaborador"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
