"use client";

import { useState, type FormEvent } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";

function parseReaisToCents(value: string) {
  const normalized = value.trim().replace(/\./g, "").replace(",", ".");
  if (!normalized) return null;

  const amount = Number(normalized);
  if (!Number.isFinite(amount) || amount <= 0) return null;

  return Math.round(amount * 100);
}

export function RequestValeDialog() {
  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState("");
  const [notes, setNotes] = useState("");
  const [isPending, setIsPending] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage(null);
    setError(null);

    const cents = parseReaisToCents(amount);
    if (!cents) {
      setError("Informe um valor válido em reais.");
      return;
    }

    setIsPending(true);
    try {
      const response = await fetch("/api/mobile/vales", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amount: cents,
          notes: notes.trim() || undefined,
        }),
      });

      if (!response.ok) {
        setError("Não foi possível enviar a solicitação. Tente novamente.");
        return;
      }

      setAmount("");
      setNotes("");
      setMessage("Solicitação enviada");
    } catch {
      setError("Não foi possível enviar a solicitação. Tente novamente.");
    } finally {
      setIsPending(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button type="button" size="lg" className="h-12 w-full">
          Solicitar vale
        </Button>
      </DialogTrigger>

      <DialogContent className="bottom-0 left-3 right-3 top-auto w-auto max-w-none translate-x-0 translate-y-0 rounded-b-none bg-card p-4 sm:bottom-auto sm:left-1/2 sm:right-auto sm:top-1/2 sm:w-full sm:max-w-md sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-2xl sm:p-6">
        <DialogHeader>
          <DialogTitle className="text-foreground">Solicitar vale</DialogTitle>
          <DialogDescription>
            Envie uma solicitação de adiantamento para aprovação do estabelecimento.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <label className="block space-y-1 text-sm font-medium text-foreground">
            <span>Valor em reais</span>
            <Input
              inputMode="decimal"
              min="0"
              placeholder="Ex.: 100,00"
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
              className="min-h-11"
              aria-invalid={Boolean(error)}
            />
          </label>

          <label className="block space-y-1 text-sm font-medium text-foreground">
            <span>Observação opcional</span>
            <textarea
              value={notes}
              maxLength={500}
              onChange={(event) => setNotes(event.target.value)}
              className="min-h-24 w-full rounded-xl border border-border/80 bg-card px-4 py-3 text-sm text-foreground shadow-sm outline-none placeholder:text-muted-foreground/60 focus-visible:border-primary/30 focus-visible:ring-2 focus-visible:ring-primary/20"
              placeholder="Motivo ou comentário para o estabelecimento"
            />
          </label>

          {message ? (
            <p className="rounded-xl bg-[#28A745]/10 px-3 py-2 text-sm font-medium text-[#166534]">
              {message}
            </p>
          ) : null}

          {error ? (
            <p className="rounded-xl bg-[#DC3545]/10 px-3 py-2 text-sm font-medium text-[#991B1B]">
              {error}
            </p>
          ) : null}

          <Button type="submit" size="lg" className="h-12 w-full" disabled={isPending}>
            {isPending ? "Enviando..." : "Enviar solicitação"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
