"use client";

import { maskPhone } from "@/lib/format-phone";
import { zodResolver } from "@hookform/resolvers/zod";
import { Pencil } from "lucide-react";
import type { ReactNode } from "react";
import { useEffect, useState } from "react";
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

import { useUpdateEmployee } from "../hooks/use-update-employee";
import type { UpdateEmployeePayload } from "../types";

const schema = z.object({
  name: z.string().trim().min(3, "Nome deve ter ao menos 3 caracteres").max(255),
  email: z.string().email("E-mail inválido").optional().or(z.literal("")),
  phone: z
    .string()
    .regex(/^\(?[1-9]{2}\)?\s?[2-9]\d{3,4}-?\d{4}$/, "Telefone inválido")
    .optional()
    .or(z.literal("")),
  user_id: z.number().int("ID deve ser inteiro").min(1, "ID inválido").optional(),
  commission_rate: z.number().min(0).max(100),
});

type FormValues = z.infer<typeof schema>;

type EditEmployeeDialogProps = {
  employee: {
    id: number;
    name: string;
    email: string | null;
    phone: string | null;
    user_id?: number | null;
    commission_rate: number;
  };
  trigger?: ReactNode;
};

function getDefaultValues(employee: EditEmployeeDialogProps["employee"]): FormValues {
  return {
    name: employee.name,
    email: employee.email ?? "",
    phone: employee.phone ?? "",
    user_id: employee.user_id ?? undefined,
    commission_rate: employee.commission_rate ?? 0,
  };
}

function getUpdateEmployeeErrorMessage(errorCode?: string): string {
  switch (errorCode) {
    case "duplicate_email":
      return "Este e-mail já está em uso por outro colaborador do salão.";
    case "duplicate_user":
      return "Este usuário já está vinculado a outro colaborador.";
    case "user_not_found":
      return "Usuário não encontrado.";
    case "validation_error":
      return "Revise os campos e tente novamente.";
    case "not_found":
      return "Colaborador não encontrado. Atualize a lista e tente novamente.";
    case "forbidden":
    case "unauthorized":
      return "Você não tem permissão para editar este colaborador.";
    default:
      return "Não foi possível salvar as alterações.";
  }
}

export function EditEmployeeDialog({ employee, trigger }: EditEmployeeDialogProps) {
  const [open, setOpen] = useState(false);
  const { mutate, isPending } = useUpdateEmployee();

  const {
    register,
    handleSubmit,
    reset,
    setError,
    setValue,
    formState: { errors, dirtyFields },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: getDefaultValues(employee),
  });

  useEffect(() => {
    if (open) {
      reset(getDefaultValues(employee));
    }
  }, [open, employee, reset]);

  function onSubmit(values: FormValues) {
    const payload: UpdateEmployeePayload = {};

    if (dirtyFields.name) {
      payload.name = values.name.trim();
    }

    if (dirtyFields.email) {
      const nextEmail = (values.email ?? "").trim();
      if (nextEmail.length > 0) {
        payload.email = nextEmail;
      }
    }

    if (dirtyFields.phone) {
      const nextPhone = (values.phone ?? "").trim();
      if (nextPhone.length > 0) {
        payload.phone = nextPhone;
      }
    }

    if (dirtyFields.commission_rate) {
      payload.commission_rate = values.commission_rate;
    }

    if (dirtyFields.user_id) {
      payload.user_id = values.user_id;
    }

    if (Object.keys(payload).length === 0) {
      setError("root", {
        message: "Altere ao menos um campo antes de salvar.",
      });
      return;
    }

    mutate(
      { id: employee.id, payload },
      {
        onSuccess: () => {
          reset(values);
          setOpen(false);
        },
        onError: (error) => {
          setError("root", {
            message: getUpdateEmployeeErrorMessage(error instanceof Error ? error.message : undefined),
          });
        },
      }
    );
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {trigger ?? (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            title="Editar"
            aria-label="Editar"
            className="text-muted-foreground hover:text-foreground"
          >
            <Pencil className="size-4" />
          </Button>
        )}
      </DialogTrigger>

      <DialogContent className="max-w-full sm:max-w-md font-sans border-border">
        <DialogHeader>
          <DialogTitle>Editar Colaborador</DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4 py-2">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={`edit-employee-name-${employee.id}`}>Nome *</Label>
            <Input
              id={`edit-employee-name-${employee.id}`}
              placeholder="Nome completo"
              {...register("name")}
            />
            {errors.name && <p className="text-xs text-destructive">{errors.name.message}</p>}
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor={`edit-employee-email-${employee.id}`}>E-mail</Label>
            <Input
              id={`edit-employee-email-${employee.id}`}
              type="email"
              placeholder="email@exemplo.com"
              {...register("email")}
            />
            {errors.email && <p className="text-xs text-destructive">{errors.email.message}</p>}
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor={`edit-employee-phone-${employee.id}`}>Telefone</Label>
            <Input
              id={`edit-employee-phone-${employee.id}`}
              type="tel"
              inputMode="tel"
              placeholder="(11) 99999-8888"
              {...register("phone")}
              onChange={(e) =>
                setValue("phone", maskPhone(e.target.value), {
                  shouldValidate: true,
                  shouldDirty: true,
                })
              }
            />
            {errors.phone && <p className="text-xs text-destructive">{errors.phone.message}</p>}
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor={`edit-employee-user-id-${employee.id}`}>ID do Usuário (opcional)</Label>
            <Input
              id={`edit-employee-user-id-${employee.id}`}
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
            <Label htmlFor={`edit-employee-commission-${employee.id}`}>Comissão padrão (%)</Label>
            <Input
              id={`edit-employee-commission-${employee.id}`}
              type="number"
              inputMode="decimal"
              min={0}
              max={100}
              step={0.01}
              {...register("commission_rate", { valueAsNumber: true })}
            />
            {errors.commission_rate && <p className="text-xs text-destructive">{errors.commission_rate.message}</p>}
            <p className="text-xs text-muted-foreground">Percentual aplicado a todos os serviços executados pelo colaborador.</p>
          </div>

          {errors.root?.message && (
            <p className="text-xs text-destructive">{errors.root.message}</p>
          )}

          <DialogFooter>
            <Button type="button" variant="ghost" size="sm" onClick={() => setOpen(false)} disabled={isPending}>
              Cancelar
            </Button>
            <Button
              type="submit"
              size="sm"
              className="bg-primary text-primary-foreground hover:bg-primary/90"
              disabled={isPending}
            >
              {isPending ? "Salvando..." : "Salvar"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
