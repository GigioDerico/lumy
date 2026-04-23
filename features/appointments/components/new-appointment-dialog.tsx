"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Plus } from "lucide-react";
import { useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useCustomers } from "@/features/customers";
import { useServices } from "@/features/services";

import { useCreateAppointment } from "../hooks/use-create-appointment";
import { useEmployeeOptions } from "../hooks/use-employee-options";

const schema = z.object({
  customer_id: z.string().uuid("Selecione um cliente"),
  service_id: z
    .string()
    .min(1, "Selecione um serviço")
    .regex(/^\d+$/, "Selecione um serviço"),
  employee_id: z
    .string()
    .min(1, "Selecione um profissional")
    .regex(/^\d+$/, "Selecione um profissional"),
  date_time: z.string().min(1, "Informe data e horário"),
  notes: z.string().optional(),
});

type FormValues = z.infer<typeof schema>;

function getCreateAppointmentErrorMessage(errorCode?: string): string {
  switch (errorCode) {
    case "validation_error":
      return "Dados inválidos. Revise os campos e tente novamente.";
    case "customer_not_found":
      return "Cliente não encontrado.";
    case "service_not_found":
      return "Serviço não encontrado.";
    case "employee_not_found":
      return "Profissional não encontrado.";
    case "appointment_conflict":
      return "O profissional já possui agendamento neste horário.";
    case "forbidden":
      return "Você não tem permissão para criar este agendamento.";
    case "unauthorized":
      return "Faça login novamente para continuar.";
    default:
      return "Não foi possível criar o agendamento.";
  }
}

function getDefaultDateTime(date?: string): string {
  if (date && /^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return `${date}T09:00`;
  }
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}T09:00`;
}

interface NewAppointmentDialogProps {
  initialDate?: string;
}

export function NewAppointmentDialog({ initialDate }: NewAppointmentDialogProps) {
  const [open, setOpen] = useState(false);
  const { mutate, isPending } = useCreateAppointment();

  const defaultDateTime = useMemo(() => getDefaultDateTime(initialDate), [initialDate]);

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      customer_id: "",
      service_id: "",
      employee_id: "",
      date_time: defaultDateTime,
      notes: "",
    },
  });

  const customersQuery = useCustomers({ page: 1, limit: 100 });
  const servicesQuery = useServices({ page: 1, limit: 100 });
  const employeesQuery = useEmployeeOptions();

  function handleClose() {
    reset({
      customer_id: "",
      service_id: "",
      employee_id: "",
      date_time: defaultDateTime,
      notes: "",
    });
    setOpen(false);
  }

  function onSubmit(values: FormValues) {
    const startTime = new Date(values.date_time);
    if (Number.isNaN(startTime.getTime())) {
      setError("date_time", { message: "Data/hora inválida" });
      return;
    }

    mutate(
      {
        customer_id: values.customer_id,
        service_id: Number(values.service_id),
        employee_id: Number(values.employee_id),
        start_time: startTime.toISOString(),
        notes: values.notes?.trim() ? values.notes.trim() : null,
      },
      {
        onSuccess: () => {
          handleClose();
        },
        onError: (error) => {
          setError("root", {
            message: getCreateAppointmentErrorMessage(error instanceof Error ? error.message : undefined),
          });
        },
      }
    );
  }

  const isLoadingOptions =
    customersQuery.isLoading || servicesQuery.isLoading || employeesQuery.isLoading;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm">
          <Plus className="size-4" />
          Novo agendamento
        </Button>
      </DialogTrigger>

      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Novo agendamento</DialogTitle>
          <DialogDescription>Preencha os dados para criar um novo horário na agenda.</DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4 py-2">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="appointment-customer">Cliente *</Label>
            <select
              id="appointment-customer"
              {...register("customer_id")}
              className="h-11 rounded-xl border border-border/80 bg-card px-4 text-sm outline-none focus-visible:border-primary/30 focus-visible:ring-2 focus-visible:ring-primary/20"
              disabled={isLoadingOptions || isPending}
            >
              <option value="">Selecione...</option>
              {(customersQuery.data?.customers ?? []).map((customer) => (
                <option key={customer.id} value={customer.id}>
                  {customer.name}
                </option>
              ))}
            </select>
            {errors.customer_id && <p className="text-xs text-destructive">{errors.customer_id.message}</p>}
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="appointment-service">Serviço *</Label>
            <select
              id="appointment-service"
              {...register("service_id")}
              className="h-11 rounded-xl border border-border/80 bg-card px-4 text-sm outline-none focus-visible:border-primary/30 focus-visible:ring-2 focus-visible:ring-primary/20"
              disabled={isLoadingOptions || isPending}
            >
              <option value="">Selecione...</option>
              {(servicesQuery.data?.services ?? [])
                .filter((service) => service.active)
                .map((service) => (
                  <option key={service.id} value={service.id}>
                    {service.name} ({service.duration_minutes} min)
                  </option>
                ))}
            </select>
            {errors.service_id && <p className="text-xs text-destructive">{errors.service_id.message}</p>}
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="appointment-employee">Profissional *</Label>
            <select
              id="appointment-employee"
              {...register("employee_id")}
              className="h-11 rounded-xl border border-border/80 bg-card px-4 text-sm outline-none focus-visible:border-primary/30 focus-visible:ring-2 focus-visible:ring-primary/20"
              disabled={isLoadingOptions || isPending}
            >
              <option value="">Selecione...</option>
              {(employeesQuery.data?.employees ?? []).map((employee) => (
                <option key={employee.id} value={employee.id}>
                  {employee.name}
                </option>
              ))}
            </select>
            {errors.employee_id && <p className="text-xs text-destructive">{errors.employee_id.message}</p>}
            {employeesQuery.isError && (
              <p className="text-xs text-destructive">
                Não foi possível carregar profissionais para seleção.
              </p>
            )}
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="appointment-date-time">Data e horário *</Label>
            <Input
              id="appointment-date-time"
              type="datetime-local"
              {...register("date_time")}
              disabled={isPending}
            />
            {errors.date_time && <p className="text-xs text-destructive">{errors.date_time.message}</p>}
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="appointment-notes">Observações</Label>
            <Input
              id="appointment-notes"
              placeholder="Opcional"
              {...register("notes")}
              disabled={isPending}
            />
          </div>

          {errors.root?.message && <p className="text-xs text-destructive">{errors.root.message}</p>}

          <DialogFooter>
            <Button type="button" variant="ghost" size="sm" onClick={handleClose} disabled={isPending}>
              Cancelar
            </Button>
            <Button type="submit" size="sm" disabled={isLoadingOptions || isPending}>
              {isPending ? "Salvando..." : "Criar agendamento"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
