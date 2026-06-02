"use client";

import { maskPhone } from "@/lib/format-phone";
import { zodResolver } from "@hookform/resolvers/zod";
import { Pencil } from "lucide-react";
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

import { formatBirthday, maskBirthday, parseBirthdayInput } from "../birthday";
import { useUpdateCustomer } from "../hooks/use-update-customer";
import type { Customer, CustomerPreferences } from "../types";

const schema = z.object({
  name: z.string().trim().min(3, "Nome deve ter ao menos 3 caracteres").max(255),
  email: z.string().email("E-mail inválido").optional().or(z.literal("")),
  phone: z
    .string()
    .regex(/^\(?[1-9]{2}\)?\s?[2-9]\d{3,4}-?\d{4}$/, "Telefone inválido")
    .optional()
    .or(z.literal("")),
  birthday: z
    .string()
    .optional()
    .or(z.literal(""))
    .refine((value) => parseBirthdayInput(value) !== null, "Use dd/mm/aaaa ou dd/mm"),
  notes: z.string().optional(),
});

type FormValues = z.infer<typeof schema>;

function getDefaultValues(customer: Customer): FormValues {
  return {
    name: customer.name,
    email: customer.email ?? "",
    phone: customer.phone ?? "",
    birthday: formatBirthday(customer) ?? "",
    notes: customer.preferences?.notes ?? "",
  };
}

function getPreferencesPayload(
  favoriteServices: number[] | undefined,
  notesValue: string | undefined
): CustomerPreferences | null {
  const trimmedNotes = (notesValue ?? "").trim();
  const hasFavoriteServices = favoriteServices !== undefined;
  const hasNotes = trimmedNotes.length > 0;

  if (!hasFavoriteServices && !hasNotes) {
    return null;
  }

  return {
    ...(hasFavoriteServices ? { favorite_services: favoriteServices } : {}),
    notes: hasNotes ? trimmedNotes : null,
  };
}

type EditCustomerDialogProps = {
  customer: Customer;
};

export function EditCustomerDialog({ customer }: EditCustomerDialogProps) {
  const [open, setOpen] = useState(false);
  const { mutate, isPending } = useUpdateCustomer();

  const {
    register,
    handleSubmit,
    reset,
    setError,
    setValue,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: getDefaultValues(customer),
  });

  useEffect(() => {
    if (open) {
      reset(getDefaultValues(customer));
    }
  }, [open, customer, reset]);

  function onSubmit(values: FormValues) {
    mutate(
      {
        id: customer.id,
        payload: {
          name: values.name.trim(),
          email: values.email || null,
          phone: values.phone || null,
          birthday: values.birthday || null,
          preferences: getPreferencesPayload(
            customer.preferences?.favorite_services,
            values.notes
          ),
        },
      },
      {
        onSuccess: () => {
          setOpen(false);
        },
        onError: (error) => {
          if (error.message === "duplicate_email") {
            setError("email", { message: "Este e-mail já está cadastrado" });
            return;
          }

          if (error.message === "not_found") {
            setError("root", {
              message: "Cliente não encontrado. Atualize a lista e tente novamente.",
            });
            return;
          }

          if (error.message === "forbidden" || error.message === "unauthorized") {
            setError("root", {
              message: "Você não tem permissão para editar este cliente.",
            });
            return;
          }

          if (error.message === "validation_error") {
            setError("root", { message: "Revise os campos e tente novamente." });
            return;
          }

          setError("root", {
            message: "Não foi possível salvar as alterações. Tente novamente.",
          });
        },
      }
    );
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button type="button" variant="ghost" size="sm">
          <Pencil className="size-4" />
          Editar
        </Button>
      </DialogTrigger>

      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Editar cliente</DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4 py-2">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={`edit-name-${customer.id}`}>Nome *</Label>
            <Input
              id={`edit-name-${customer.id}`}
              placeholder="Nome completo"
              {...register("name")}
            />
            {errors.name && <p className="text-xs text-destructive">{errors.name.message}</p>}
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor={`edit-email-${customer.id}`}>E-mail</Label>
            <Input
              id={`edit-email-${customer.id}`}
              type="email"
              placeholder="email@exemplo.com"
              {...register("email")}
            />
            {errors.email && <p className="text-xs text-destructive">{errors.email.message}</p>}
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor={`edit-phone-${customer.id}`}>Telefone</Label>
            <Input
              id={`edit-phone-${customer.id}`}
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
            <Label htmlFor={`edit-birthday-${customer.id}`}>Aniversário</Label>
            <Input
              id={`edit-birthday-${customer.id}`}
              inputMode="numeric"
              placeholder="dd/mm/aaaa ou dd/mm"
              {...register("birthday")}
              onChange={(e) =>
                setValue("birthday", maskBirthday(e.target.value), {
                  shouldValidate: true,
                  shouldDirty: true,
                })
              }
            />
            {errors.birthday && <p className="text-xs text-destructive">{errors.birthday.message}</p>}
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor={`edit-notes-${customer.id}`}>Observações</Label>
            <Input
              id={`edit-notes-${customer.id}`}
              placeholder="Ex: prefere atendimento à tarde"
              {...register("notes")}
            />
          </div>

          {errors.root?.message && (
            <p className="text-xs text-destructive">{errors.root.message}</p>
          )}

          <DialogFooter>
            <Button type="button" variant="ghost" size="sm" onClick={() => setOpen(false)} disabled={isPending}>
              Cancelar
            </Button>
            <Button type="submit" size="sm" disabled={isPending}>
              {isPending ? "Salvando..." : "Salvar alterações"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
