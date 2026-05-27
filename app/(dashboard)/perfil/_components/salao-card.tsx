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
};

export function SalaoCard({ salonName, salonCreatedAt }: SalaoCardProps) {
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
    defaultValues: { name: salonName },
  });

  async function onSubmit(data: UpdateSalonInput) {
    setIsLoading(true);
    try {
      const result = await updateSalon(data);
      if (!result.success) {
        toast.error(result.error);
        return;
      }
      toast.success("Dados do salão atualizados!");
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <div className="rounded-xl border border-border bg-card p-5 shadow-sm">
      <div className="mb-4">
        <h2 className="text-base font-semibold text-foreground">Salão</h2>
        <p className="text-sm text-muted-foreground">Dados do seu estabelecimento</p>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="salonName">Nome do salão</Label>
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

        <p className="text-xs text-muted-foreground">Cadastrado em {dataFormatada}</p>

        <Button type="submit" disabled={isLoading} className="min-h-11">
          {isLoading ? "Salvando..." : "Salvar"}
        </Button>
      </form>
    </div>
  );
}
