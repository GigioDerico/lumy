"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Plus } from "lucide-react";
import { useQuery } from "@tanstack/react-query";

import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import { useCreateVale } from "../hooks/use-create-vale";

const FormSchema = z.object({
  employeePublicId: z.string().min(1, "Selecione um colaborador"),
  reason: z.string().min(1, "Motivo obrigatório"),
  amountBrl: z.string().min(1, "Valor obrigatório").refine(
    (v) => !isNaN(parseFloat(v.replace(",", "."))) && parseFloat(v.replace(",", ".")) > 0,
    "Valor inválido"
  ),
  dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida"),
});

type FormValues = z.infer<typeof FormSchema>;

type EmployeeOption = { id: number; name: string };

function useEmployeeOptions() {
  return useQuery<{ employees: EmployeeOption[] }, Error>({
    queryKey: ["employees", "options"],
    queryFn: async () => {
      const res = await fetch("/api/employees/options");
      if (!res.ok) throw new Error("Erro ao carregar colaboradores");
      return res.json() as Promise<{ employees: EmployeeOption[] }>;
    },
    staleTime: 60_000,
  });
}

export function NovoValeDialog() {
  const [open, setOpen] = useState(false);
  const { mutate, isPending } = useCreateVale();
  const { data: employeesData } = useEmployeeOptions();

  const { register, handleSubmit, reset, formState: { errors } } = useForm<FormValues>({
    resolver: zodResolver(FormSchema),
  });

  function onSubmit(values: FormValues) {
    const amountCentavos = Math.round(
      parseFloat(values.amountBrl.replace(",", ".")) * 100
    );
    mutate(
      {
        employeePublicId: parseInt(values.employeePublicId, 10),
        reason: values.reason,
        amount: amountCentavos,
        dueDate: values.dueDate,
      },
      { onSuccess: () => { reset(); setOpen(false); } }
    );
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" className="gap-2">
          <Plus className="size-4" />
          Novo Vale
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Novo Vale</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="employeePublicId">Colaborador</Label>
            <select
              id="employeePublicId"
              {...register("employeePublicId")}
              className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <option value="">Selecione...</option>
              {(employeesData?.employees ?? []).map((e) => (
                <option key={e.id} value={String(e.id)}>{e.name}</option>
              ))}
            </select>
            {errors.employeePublicId && (
              <p className="text-xs text-destructive">{errors.employeePublicId.message}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="reason">Motivo</Label>
            <Input id="reason" placeholder="Ex: Adiantamento salarial" {...register("reason")} />
            {errors.reason && (
              <p className="text-xs text-destructive">{errors.reason.message}</p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="amountBrl">Valor (R$)</Label>
              <Input id="amountBrl" placeholder="0,00" {...register("amountBrl")} />
              {errors.amountBrl && (
                <p className="text-xs text-destructive">{errors.amountBrl.message}</p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="dueDate">Vencimento</Label>
              <Input id="dueDate" type="date" {...register("dueDate")} />
              {errors.dueDate && (
                <p className="text-xs text-destructive">{errors.dueDate.message}</p>
              )}
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending ? "Salvando..." : "Salvar"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
