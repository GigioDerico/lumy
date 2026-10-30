"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { updateSalon, updateSalonSchema, type UpdateSalonInput } from "@/features/perfil";

type SalaoCardProps = {
  salonName: string;
  salonCreatedAt: string;
  professionalServicePricesVisible: boolean;
};

export function SalaoCard({ salonName, salonCreatedAt, professionalServicePricesVisible }: SalaoCardProps) {
  const [isLoading, setIsLoading] = useState(false);

  const dataFormatada = new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  }).format(new Date(salonCreatedAt));

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<UpdateSalonInput>({
    resolver: zodResolver(updateSalonSchema),
    defaultValues: { name: salonName, professional_service_prices_visible: professionalServicePricesVisible },
  });

  async function onSubmit(data: UpdateSalonInput) {
    setIsLoading(true);
    try {
      const result = await updateSalon(data);
      if (!result.success) {
        toast.error(result.error);
        return;
      }
      toast.success("Dados do estabelecimento atualizados!");
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <div className="rounded-xl border border-border bg-card p-5 shadow-sm">
      <div className="mb-4">
        <h2 className="text-base font-semibold text-foreground">Estabelecimento</h2>
        <p className="text-sm text-muted-foreground">Dados do seu estabelecimento</p>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="salonName">Nome do estabelecimento</Label>
          <Input
            id="salonName"
            type="text"
            placeholder="Nome do estabelecimento"
            {...register("name")}
          />
          {errors.name && (
            <p className="text-xs text-destructive">{errors.name.message}</p>
          )}
        </div>

        <fieldset className="min-w-0 space-y-2">
          <legend className="text-sm font-medium">Valores visíveis para profissionais</legend>
          <p className="text-sm text-muted-foreground">
            Escolha o que seus profissionais veem na lista de serviços realizados em Meus Ganhos.
          </p>
          <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border border-border px-3 py-2 text-sm">
            <input type="checkbox" className="size-5 shrink-0 accent-primary" {...register("professional_service_prices_visible")} />
            <span>Exibir valor do serviço e comissão</span>
          </label>
          <p className="text-sm text-muted-foreground">
            Desmarque para exibir somente as comissões, sem os preços e totais dos serviços.
          </p>
        </fieldset>

        <p className="text-xs text-muted-foreground">Cadastrado em {dataFormatada}</p>

        <Button type="submit" disabled={isLoading} className="min-h-11">
          {isLoading ? "Salvando..." : "Salvar"}
        </Button>
      </form>

    </div>
  );
}
