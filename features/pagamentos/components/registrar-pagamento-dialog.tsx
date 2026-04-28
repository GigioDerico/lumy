"use client";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Plus } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FORMAS_PAGAMENTO, type FormaPagamento } from "../types";
import { useRegistrarPagamento } from "../hooks/use-registrar-pagamento";

const FormSchema = z.object({
  amountBrl: z.string().min(1, "Valor obrigatório").refine(
    (v) => !isNaN(parseFloat(v.replace(",", "."))) && parseFloat(v.replace(",", ".")) > 0,
    "Valor inválido"
  ),
  paymentMethod: z.enum(FORMAS_PAGAMENTO as [string, ...string[]]),
  description: z.string().optional(),
  comandaPublicId: z.string().optional(),
});

type FormValues = z.infer<typeof FormSchema>;

export function RegistrarPagamentoDialog() {
  const [open, setOpen] = useState(false);
  const { mutate, isPending } = useRegistrarPagamento();
  const { register, handleSubmit, reset, formState: { errors } } = useForm<FormValues>({ resolver: zodResolver(FormSchema) });

  function onSubmit(values: FormValues) {
    const amountCentavos = Math.round(parseFloat(values.amountBrl.replace(",", ".")) * 100);
    mutate(
      {
        amount: amountCentavos,
        paymentMethod: values.paymentMethod as FormaPagamento,
        description: values.description,
        comandaPublicId: values.comandaPublicId ? parseInt(values.comandaPublicId, 10) : undefined,
      },
      { onSuccess: () => { reset(); setOpen(false); } }
    );
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" className="gap-2"><Plus className="size-4" /> Registrar Pagamento</Button>
      </DialogTrigger>
      <DialogContent className="max-w-md">
        <DialogHeader><DialogTitle>Registrar Pagamento</DialogTitle></DialogHeader>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="amountBrl">Valor (R$)</Label>
              <Input id="amountBrl" placeholder="0,00" {...register("amountBrl")} />
              {errors.amountBrl && <p className="text-xs text-destructive">{errors.amountBrl.message}</p>}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="paymentMethod">Forma de Pagamento</Label>
              <select id="paymentMethod" {...register("paymentMethod")} className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 min-h-[44px]">
                <option value="">Selecione...</option>
                {FORMAS_PAGAMENTO.map((f) => <option key={f} value={f}>{f}</option>)}
              </select>
              {errors.paymentMethod && <p className="text-xs text-destructive">{errors.paymentMethod.message}</p>}
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="comandaPublicId">Comanda (opcional)</Label>
            <Input id="comandaPublicId" placeholder="Número da comanda" {...register("comandaPublicId")} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="description">Descrição (opcional)</Label>
            <Input id="description" placeholder="Detalhes..." {...register("description")} />
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancelar</Button>
            <Button type="submit" disabled={isPending}>{isPending ? "Salvando..." : "Salvar"}</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
