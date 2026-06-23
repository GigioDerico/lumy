"use client";

import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { Check, Copy } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { updateSalon, updateSalonSchema, type UpdateSalonInput } from "@/features/perfil";

type SalaoCardProps = {
  salonId: string;
  salonName: string;
  salonCreatedAt: string;
};

export function SalaoCard({ salonId, salonName, salonCreatedAt }: SalaoCardProps) {
  const [isLoading, setIsLoading] = useState(false);
  const [bookingUrl, setBookingUrl] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    // origin só existe no client (não no SSR); derivar via efeito é o padrão correto aqui.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setBookingUrl(`${window.location.origin}/agendar/${salonId}`);
  }, [salonId]);

  async function copyBookingUrl() {
    try {
      await navigator.clipboard.writeText(bookingUrl);
      setCopied(true);
      toast.success("Link copiado!");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Não foi possível copiar. Copie manualmente.");
    }
  }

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

      <div className="mt-6 border-t border-border pt-5">
        <Label htmlFor="bookingUrl">Link de agendamento</Label>
        <p className="mt-1 text-xs text-muted-foreground">
          Compartilhe com seus clientes para que agendem online.
        </p>
        <div className="mt-2 flex flex-col gap-2 sm:flex-row">
          <Input
            id="bookingUrl"
            type="text"
            readOnly
            value={bookingUrl}
            onFocus={(e) => e.currentTarget.select()}
            className="font-mono text-xs"
          />
          <Button
            type="button"
            variant="outline"
            onClick={copyBookingUrl}
            disabled={!bookingUrl}
            className="min-h-11 shrink-0 gap-2"
          >
            {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
            {copied ? "Copiado" : "Copiar"}
          </Button>
        </div>
      </div>
    </div>
  );
}
