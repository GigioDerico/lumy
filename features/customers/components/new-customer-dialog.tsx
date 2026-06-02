"use client";

import { maskPhone } from "@/lib/format-phone";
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

import { maskBirthday, parseBirthdayInput } from "../birthday";
import { useCreateCustomer } from "../hooks/use-create-customer";

const schema = z.object({
  name:  z.string().min(3, "Nome deve ter ao menos 3 caracteres").max(255),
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

export function NewCustomerDialog() {
  const [open, setOpen] = useState(false);
  const { mutate, isPending } = useCreateCustomer();

  const {
    register,
    handleSubmit,
    reset,
    setError,
    setValue,
    formState: { errors },
  } = useForm<FormValues>({ resolver: zodResolver(schema) });

  function onSubmit(values: FormValues) {
    mutate(
      {
        name:        values.name.trim(),
        email:       values.email || undefined,
        phone:       values.phone || undefined,
        birthday:    values.birthday || null,
        preferences: values.notes ? { notes: values.notes } : undefined,
      },
      {
        onSuccess: () => {
          reset();
          setOpen(false);
        },
        onError: (err) => {
          if (err.message === "duplicate_email") {
            setError("email", { message: "Este e-mail já está cadastrado" });
          }
        },
      }
    );
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm">
          <UserPlus />
          Novo cliente
        </Button>
      </DialogTrigger>

      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Novo cliente</DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4 py-2">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="name">Nome *</Label>
            <Input id="name" placeholder="Nome completo" {...register("name")} />
            {errors.name && (
              <p className="text-xs text-destructive">{errors.name.message}</p>
            )}
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="email">E-mail</Label>
            <Input id="email" type="email" placeholder="email@exemplo.com" {...register("email")} />
            {errors.email && (
              <p className="text-xs text-destructive">{errors.email.message}</p>
            )}
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="phone">Telefone</Label>
            <Input
              id="phone"
              type="tel"
              inputMode="tel"
              placeholder="(11) 99999-8888"
              {...register("phone")}
              onChange={(e) =>
                setValue("phone", maskPhone(e.target.value), { shouldValidate: true })
              }
            />
            {errors.phone && (
              <p className="text-xs text-destructive">{errors.phone.message}</p>
            )}
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="birthday">Aniversário</Label>
            <Input
              id="birthday"
              inputMode="numeric"
              placeholder="dd/mm/aaaa ou dd/mm"
              {...register("birthday")}
              onChange={(e) =>
                setValue("birthday", maskBirthday(e.target.value), { shouldValidate: true })
              }
            />
            {errors.birthday && (
              <p className="text-xs text-destructive">{errors.birthday.message}</p>
            )}
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="notes">Observações</Label>
            <Input id="notes" placeholder="Ex: alergia a ácido acrílico" {...register("notes")} />
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => { reset(); setOpen(false); }}
              disabled={isPending}
            >
              Cancelar
            </Button>
            <Button type="submit" size="sm" disabled={isPending}>
              {isPending ? "Salvando…" : "Criar cliente"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
