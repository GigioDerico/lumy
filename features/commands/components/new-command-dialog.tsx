"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { AlertTriangle, Eye, Plus } from "lucide-react";
import { useState, useEffect } from "react";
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
import { Label } from "@/components/ui/label";
import { useEmployeeOptions } from "@/features/appointments";
import { useCustomers } from "@/features/customers";
import { useServices } from "@/features/services";
import { useCheckDuplicateCommand } from "@/features/recepcao";
import { CommandDetailsDialog } from "./command-details-dialog";

import { useAddService } from "../hooks/use-add-service";
import { useOpenCommand } from "../hooks/use-open-command";

const schema = z
  .object({
    customer_id: z.string().uuid("Selecione um cliente"),
    service_public_id: z.string().refine(
      (value) => value === "" || /^\d+$/.test(value),
      "Selecione um serviço"
    ),
    employee_public_id: z.string().refine(
      (value) => value === "" || /^\d+$/.test(value),
      "Selecione um profissional"
    ),
  })
  .refine((value) => !value.service_public_id || Boolean(value.employee_public_id), {
    message: "Selecione o profissional responsável",
    path: ["employee_public_id"],
  });

type FormValues = z.infer<typeof schema>;

function getCommandErrorMessage(errorCode?: string): string {
  switch (errorCode) {
    case "validation_error":
      return "Dados inválidos. Revise os campos e tente novamente.";
    case "customer_not_found":
      return "Cliente não encontrado.";
    case "service_not_found":
      return "Serviço não encontrado.";
    case "employee_not_found":
      return "Profissional não encontrado.";
    case "duplicate_command":
      return "Cliente já possui uma comanda em aberto.";
    case "forbidden":
      return "Você não tem permissão para abrir comanda.";
    case "unauthorized":
      return "Faça login novamente para continuar.";
    default:
      return "Não foi possível abrir a comanda.";
  }
}

export function NewCommandDialog() {
  const [isOpen, setIsOpen] = useState(false);
  const addService = useAddService();
  const openCommand = useOpenCommand();
  const customersQuery = useCustomers({ page: 1, limit: 100 });
  const servicesQuery = useServices({ page: 1, limit: 100 });
  const employeesQuery = useEmployeeOptions();

  const {
    register,
    handleSubmit,
    watch,
    reset,
    setError,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      customer_id: "",
      service_public_id: "",
      employee_public_id: "",
    },
  });

  const selectedCustomerId = watch("customer_id");
  const duplicateCheck = useCheckDuplicateCommand(
    selectedCustomerId || null
  );

  function handleClose() {
    reset({
      customer_id: "",
      service_public_id: "",
      employee_public_id: "",
    });
    setIsOpen(false);
  }

  function onSubmit(values: FormValues) {
    if (duplicateCheck.data?.has_duplicate) {
      setError("root", {
        message: `Cliente já possui comanda em aberto #${duplicateCheck.data.existing_command?.public_id}. Visualize a comanda existente antes de prosseguir.`,
      });
      return;
    }

    if (!values.service_public_id) {
      openCommand.mutate(
        { customer_id: values.customer_id },
        {
          onSuccess: () => {
            handleClose();
          },
          onError: (mutationError) => {
            const msg = mutationError instanceof Error ? mutationError.message : undefined;
            if (msg === "duplicate_command") {
              setError("root", {
                message: "Cliente já possui uma comanda em aberto.",
              });
            } else {
              setError("root", {
                message: getCommandErrorMessage(msg),
              });
            }
          },
        }
      );
      return;
    }

    const servicePublicId = Number(values.service_public_id);
    const selectedService = (servicesQuery.data?.services ?? []).find(
      (service) => service.id === servicePublicId
    );

    if (!selectedService) {
      setError("service_public_id", { message: "Serviço inválido" });
      return;
    }

    addService.mutate(
      {
        customer_id: values.customer_id,
        service_public_id: servicePublicId,
        employee_public_id: Number(values.employee_public_id),
        price: selectedService.price,
      },
      {
        onSuccess: () => {
          handleClose();
        },
        onError: (mutationError) => {
          setError("root", {
            message: getCommandErrorMessage(
              mutationError instanceof Error ? mutationError.message : undefined
            ),
          });
        },
      }
    );
  }

  const isLoadingOptions =
    customersQuery.isLoading || servicesQuery.isLoading || employeesQuery.isLoading;
  const isSubmitting = addService.isPending || openCommand.isPending;
  const hasDuplicate = duplicateCheck.data?.has_duplicate ?? false;
  const duplicateCommandId = duplicateCheck.data?.existing_command?.id;

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button size="sm" className="gap-1.5">
          <Plus className="size-4" />
          Nova comanda
        </Button>
      </DialogTrigger>

      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Nova comanda</DialogTitle>
          <DialogDescription>
            Você pode abrir a comanda vazia ou já incluir o primeiro serviço.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4 py-2">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="command-customer">Cliente *</Label>
            <select
              id="command-customer"
              {...register("customer_id")}
              className="h-11 rounded-xl border border-border/80 bg-card px-4 text-sm outline-none focus-visible:border-primary/30 focus-visible:ring-2 focus-visible:ring-primary/20"
              disabled={isLoadingOptions || isSubmitting}
            >
              <option value="">Selecione...</option>
              {(customersQuery.data?.customers ?? []).map((customer) => (
                <option key={customer.id} value={customer.id}>
                  {customer.name}
                </option>
              ))}
            </select>
            {errors.customer_id && (
              <p className="text-xs text-destructive">{errors.customer_id.message}</p>
            )}
          </div>

          {hasDuplicate && duplicateCommandId && (
            <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3">
              <AlertTriangle className="size-4 text-amber-600 mt-0.5 shrink-0" />
              <div className="flex-1">
                <p className="text-sm font-medium text-amber-800">
                  Cliente já possui comanda em aberto
                </p>
                <p className="text-xs text-amber-700 mt-0.5">
                  Comanda #{duplicateCheck.data?.existing_command?.public_id} ·{" "}
                  {duplicateCheck.data?.existing_command?.status === "em_aberto"
                    ? "Em aberto"
                    : duplicateCheck.data?.existing_command?.status === "em_atendimento"
                    ? "Em atendimento"
                    : "Aguardando pagamento"}
                </p>
                <div className="mt-2">
                  <CommandDetailsDialog
                    commandId={duplicateCommandId}
                    trigger={
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-800 hover:underline">
                        <Eye className="size-3" />
                        Visualizar comanda existente
                      </span>
                    }
                  />
                </div>
              </div>
            </div>
          )}

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="command-service">Serviço inicial (opcional)</Label>
            <select
              id="command-service"
              {...register("service_public_id")}
              className="h-11 rounded-xl border border-border/80 bg-card px-4 text-sm outline-none focus-visible:border-primary/30 focus-visible:ring-2 focus-visible:ring-primary/20"
              disabled={isLoadingOptions || isSubmitting}
            >
              <option value="">Nenhum serviço (abrir vazia)</option>
              {(servicesQuery.data?.services ?? [])
                .filter((service) => service.active)
                .map((service) => (
                  <option key={service.id} value={service.id}>
                    {service.name} (R$ {service.price.toFixed(2)})
                  </option>
                ))}
            </select>
            {errors.service_public_id && (
              <p className="text-xs text-destructive">{errors.service_public_id.message}</p>
            )}
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="command-employee">Profissional responsável</Label>
            <select
              id="command-employee"
              {...register("employee_public_id")}
              className="h-11 rounded-xl border border-border/80 bg-card px-4 text-sm outline-none focus-visible:border-primary/30 focus-visible:ring-2 focus-visible:ring-primary/20"
              disabled={isLoadingOptions || isSubmitting}
            >
              <option value="">Selecione ao lançar serviço...</option>
              {(employeesQuery.data?.employees ?? []).map((employee) => (
                <option key={employee.id} value={employee.id}>
                  {employee.name}
                </option>
              ))}
            </select>
            {errors.employee_public_id && (
              <p className="text-xs text-destructive">{errors.employee_public_id.message}</p>
            )}
          </div>

          {(customersQuery.isError || servicesQuery.isError || employeesQuery.isError) && (
            <p className="text-xs text-destructive">
              Não foi possível carregar clientes, serviços ou profissionais para abrir comanda.
            </p>
          )}

          {errors.root?.message && (
            <p className="text-xs text-destructive">{errors.root.message}</p>
          )}

          <DialogFooter>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleClose}
              disabled={isSubmitting}
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              size="sm"
              disabled={isLoadingOptions || isSubmitting || hasDuplicate}
            >
              {isSubmitting ? "Salvando..." : "Abrir comanda"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
