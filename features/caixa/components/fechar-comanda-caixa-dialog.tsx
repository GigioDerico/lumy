"use client";

import { useEffect, useMemo, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Plus, Receipt, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { useEmployeeOptions } from "@/features/appointments";
import {
  useCloseCommand,
  useCommandDetails,
  type PaymentEntry,
  type PaymentMethod,
} from "@/features/commands";
import { useServices } from "@/features/services";

interface FecharComandaCaixaDialogProps {
  commandId: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onClosed: () => void;
}

const PAYMENT_METHODS: PaymentMethod[] = ["Dinheiro", "PIX", "Cartão"];

const ERROR_MESSAGES: Record<string, string> = {
  comanda_not_found: "Comanda não encontrada.",
  command_not_found: "Comanda não encontrada.",
  not_found: "Comanda não encontrada.",
  already_closed: "Comanda já foi fechada.",
  caixa_closed: "Abra o caixa antes de finalizar comandas.",
  invalid_amount: "Valor de pagamento inválido.",
  amount_mismatch: "Valor do pagamento não corresponde ao total.",
  invalid_payment: "Informe ao menos uma forma de pagamento válida.",
  unauthorized: "Sessão expirada.",
  forbidden: "Sem permissão para fechar comanda.",
};

interface PaymentDraft {
  commandId: string;
  totalAmount: number;
  payments: PaymentEntry[];
  inputValues: string[];
}

function formatCurrency(value: number): string {
  return value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function formatDateTime(isoString: string): string {
  return new Date(isoString).toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "America/Sao_Paulo",
  });
}

function parseMonetaryInput(raw: string): number {
  if (!raw.trim()) return 0;
  const cleaned = raw.trim().replace(/[^\d,.]/g, "");
  let normalized = cleaned;

  if (normalized.includes(",") && normalized.includes(".")) {
    normalized = normalized.replace(/\./g, "").replace(",", ".");
  } else if (normalized.includes(",")) {
    normalized = normalized.replace(",", ".");
  }

  const value = Number.parseFloat(normalized);
  if (!Number.isFinite(value) || value < 0) return 0;

  return Number(value.toFixed(2));
}

function valueToInput(value: number): string {
  if (value <= 0) return "";
  return value.toFixed(2).replace(".", ",");
}

function roundCurrency(value: number): number {
  return Number(value.toFixed(2));
}

function normalizePaymentsForClose(payments: PaymentEntry[], totalAmount: number): PaymentEntry[] {
  let accumulated = 0;
  const normalizedPayments: PaymentEntry[] = [];

  for (const payment of payments) {
    const remainingAmount = roundCurrency(totalAmount - accumulated);
    if (remainingAmount <= 0) break;

    const amount = roundCurrency(Math.min(payment.amount, remainingAmount));
    if (amount <= 0) continue;

    normalizedPayments.push({ method: payment.method, amount });
    accumulated = roundCurrency(accumulated + amount);
  }

  return normalizedPayments;
}

export function FecharComandaCaixaDialog({
  commandId,
  open,
  onOpenChange,
  onClosed,
}: FecharComandaCaixaDialogProps) {
  const detailsQuery = useCommandDetails(open ? commandId : null);
  const closeCommand = useCloseCommand();
  const queryClient = useQueryClient();
  const servicesQuery = useServices({ page: 1, limit: 100 });
  const employeesQuery = useEmployeeOptions();
  const [paymentDraft, setPaymentDraft] = useState<PaymentDraft | null>(null);
  const [error, setError] = useState("");
  const [addServiceId, setAddServiceId] = useState("");
  const [addEmployeeId, setAddEmployeeId] = useState("");
  const [addError, setAddError] = useState("");

  const addItem = useMutation({
    mutationFn: async (vars: { servicePublicId: number; employeePublicId: number }) => {
      const res = await fetch(`/api/comandas/${commandId}/items`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(vars),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({ error: "unknown_error" }));
        throw new Error((err as { error?: string }).error ?? `HTTP ${res.status}`);
      }
    },
    onSuccess: () => {
      void detailsQuery.refetch();
      void queryClient.invalidateQueries({ queryKey: ["cashier", "session-commands"] });
      setAddServiceId("");
      setAddEmployeeId("");
      setAddError("");
      setPaymentDraft(null);
      toast.success("Serviço adicionado.");
    },
    onError: (err: Error) => {
      const msgs: Record<string, string> = {
        comanda_finalizada: "Comanda fechada não pode ser editada.",
        service_not_found: "Serviço não encontrado.",
        employee_not_found: "Profissional não encontrado.",
      };
      setAddError(msgs[err.message] ?? "Erro ao adicionar serviço.");
    },
  });

  const isOptionsLoading = servicesQuery.isLoading || employeesQuery.isLoading;

  function handleAddService() {
    setAddError("");
    if (!addServiceId) {
      setAddError("Selecione um serviço.");
      return;
    }
    if (!addEmployeeId) {
      setAddError("Selecione um profissional.");
      return;
    }
    addItem.mutate({
      servicePublicId: Number(addServiceId),
      employeePublicId: Number(addEmployeeId),
    });
  }

  const totalAmount = detailsQuery.data?.total_amount ?? 0;
  const defaultPayments = useMemo<PaymentEntry[]>(() => {
    return detailsQuery.data ? [{ method: "Dinheiro", amount: detailsQuery.data.total_amount }] : [];
  }, [detailsQuery.data]);
  const defaultInputValues = useMemo<string[]>(() => {
    return detailsQuery.data ? [valueToInput(detailsQuery.data.total_amount)] : [];
  }, [detailsQuery.data]);
  const currentDraft =
    detailsQuery.data &&
    paymentDraft?.commandId === detailsQuery.data.id &&
    paymentDraft.totalAmount === detailsQuery.data.total_amount
      ? paymentDraft
      : null;
  const payments = currentDraft ? currentDraft.payments : defaultPayments;
  const inputValues = currentDraft ? currentDraft.inputValues : defaultInputValues;
  const totalPaid = useMemo(
    () => Number(payments.reduce((sum, payment) => sum + payment.amount, 0).toFixed(2)),
    [payments]
  );
  const remaining = Number(Math.max(0, totalAmount - totalPaid).toFixed(2));
  const change = Number(Math.max(0, totalPaid - totalAmount).toFixed(2));
  const canConfirm =
    Boolean(detailsQuery.data) &&
    payments.length > 0 &&
    payments.every((payment) => payment.amount > 0) &&
    totalPaid >= totalAmount &&
    !closeCommand.isPending;

  useEffect(() => {
    if (!open) return;

    const timeout = window.setTimeout(() => {
      setPaymentDraft(null);
      setError("");
      setAddServiceId("");
      setAddEmployeeId("");
      setAddError("");
    }, 0);

    return () => window.clearTimeout(timeout);
  }, [commandId, open]);

  function updateDraft(nextPayments: PaymentEntry[], nextInputValues: string[]) {
    if (!detailsQuery.data) return;
    setPaymentDraft({
      commandId: detailsQuery.data.id,
      totalAmount: detailsQuery.data.total_amount,
      payments: nextPayments,
      inputValues: nextInputValues,
    });
  }

  function addPayment() {
    updateDraft([...payments, { method: "Dinheiro", amount: 0 }], [...inputValues, ""]);
    setError("");
  }

  function removePayment(index: number) {
    updateDraft(
      payments.filter((_, itemIndex) => itemIndex !== index),
      inputValues.filter((_, itemIndex) => itemIndex !== index)
    );
    setError("");
  }

  function updatePaymentMethod(index: number, method: PaymentMethod) {
    updateDraft(
      payments.map((payment, itemIndex) => (itemIndex === index ? { ...payment, method } : payment)),
      inputValues
    );
    setError("");
  }

  function updatePaymentAmount(index: number, rawValue: string) {
    updateDraft(
      payments.map((payment, itemIndex) =>
        itemIndex === index ? { ...payment, amount: parseMonetaryInput(rawValue) } : payment
      ),
      inputValues.map((value, itemIndex) => (itemIndex === index ? rawValue : value))
    );
    setError("");
  }

  function fillRemaining(index: number) {
    const others = payments.reduce((sum, payment, itemIndex) => {
      return itemIndex === index ? sum : sum + payment.amount;
    }, 0);
    const value = Math.max(0, Number((totalAmount - others).toFixed(2)));

    updateDraft(
      payments.map((payment, itemIndex) => (itemIndex === index ? { ...payment, amount: value } : payment)),
      inputValues.map((input, itemIndex) => (itemIndex === index ? valueToInput(value) : input))
    );
    setError("");
  }

  function handleSubmit() {
    if (!commandId) return;

    if (payments.length === 0) {
      setError("Adicione pelo menos uma forma de pagamento.");
      return;
    }

    if (payments.some((payment) => payment.amount <= 0)) {
      setError("Todos os pagamentos devem ter valor maior que zero.");
      return;
    }

    if (totalPaid < totalAmount) {
      setError(`Faltam ${formatCurrency(remaining)} para completar o valor.`);
      return;
    }

    const normalizedPayments = normalizePaymentsForClose(payments, totalAmount);

    closeCommand.mutate(
      { ticketId: commandId, payload: { payments: normalizedPayments } },
      {
        onSuccess: () => {
          toast.success("Comanda fechada com sucesso.");
          onClosed();
          setPaymentDraft(null);
          setError("");
          onOpenChange(false);
        },
        onError: (mutationError: Error) => {
          setError(ERROR_MESSAGES[mutationError.message] ?? "Erro ao fechar comanda.");
          if (mutationError.message === "already_closed") {
            onClosed();
          }
        },
      }
    );
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) {
          setPaymentDraft(null);
          setError("");
        }
        onOpenChange(nextOpen);
      }}
    >
      <DialogContent className="flex h-[100dvh] max-h-[100dvh] max-w-full flex-col overflow-hidden rounded-none border-x-0 p-0 sm:h-auto sm:max-h-[92vh] sm:max-w-[56rem] sm:rounded-2xl sm:border-x [&>button]:min-h-[44px] [&>button]:min-w-[44px]">
        <DialogHeader className="border-b border-border/60 px-5 py-4 pr-16">
          <DialogTitle className="flex items-center gap-2 text-base">
            <Receipt className="size-5 text-primary" />
            Fechar comanda
          </DialogTitle>
          <DialogDescription className="sr-only">
            Confirme os itens e registre o pagamento para fechar a comanda.
          </DialogDescription>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto px-4 py-4 sm:px-5">
          {detailsQuery.isLoading ? (
            <div className="space-y-3">
              <Skeleton className="h-24 rounded-2xl" />
              <Skeleton className="h-40 rounded-2xl" />
              <Skeleton className="h-56 rounded-2xl" />
            </div>
          ) : detailsQuery.isError ? (
            <div className="rounded-2xl border border-destructive/20 bg-card p-4">
              <p className="text-sm font-semibold text-destructive">Erro ao carregar comanda</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Não foi possível buscar os detalhes para fechamento.
              </p>
              <Button
                type="button"
                variant="outline"
                className="mt-3 min-h-[44px] rounded-full"
                onClick={() => void detailsQuery.refetch()}
              >
                Tentar novamente
              </Button>
            </div>
          ) : detailsQuery.data ? (
            <div className="grid gap-4 lg:grid-cols-[1fr_420px]">
              <div className="space-y-4">
                <section className="rounded-2xl border border-border/60 bg-card p-4">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-[0.08em] text-muted-foreground">
                        Cliente
                      </p>
                      <p className="mt-2 text-sm font-semibold text-foreground">
                        {detailsQuery.data.customer?.name ?? "Cliente não identificado"}
                      </p>
                    </div>
                    <div className="rounded-full border border-border/60 bg-card px-3 py-2 text-xs font-semibold text-muted-foreground">
                      Comanda CMD-{String(detailsQuery.data.public_id).padStart(4, "0")}
                    </div>
                  </div>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {detailsQuery.data.customer?.phone ?? "Telefone não informado"}
                  </p>
                  <p className="mt-2 text-xs text-muted-foreground">
                    Aberta em {formatDateTime(detailsQuery.data.open_time)}
                  </p>
                </section>

                <section className="rounded-2xl border border-border/60 bg-card p-4">
                  <h3 className="text-sm font-semibold text-foreground">Serviços e atendentes</h3>
                  {detailsQuery.data.items.length === 0 ? (
                    <p className="mt-3 text-sm text-muted-foreground">Nenhum serviço adicionado.</p>
                  ) : (
                    <ul className="mt-3 divide-y divide-border/60">
                      {detailsQuery.data.items.map((item) => (
                        <li
                          key={item.id}
                          className="grid gap-2 py-3 first:pt-0 last:pb-0 sm:grid-cols-[minmax(0,1fr)_auto]"
                        >
                          <div className="min-w-0">
                            <p className="break-words text-sm font-medium text-foreground">
                              {item.service.name}
                              {item.quantity > 1 ? ` x${item.quantity}` : ""}
                            </p>
                            <p className="mt-0.5 text-xs text-muted-foreground">
                              {item.employee?.name ?? "Atendente não informado"}
                            </p>
                          </div>
                          <p className="text-sm font-semibold tabular-nums text-foreground sm:text-right">
                            {formatCurrency(item.price)}
                          </p>
                        </li>
                      ))}
                    </ul>
                  )}
                  <div className="mt-4 border-t border-dashed border-border pt-4">
                    <p className="text-xs font-semibold uppercase tracking-[0.08em] text-muted-foreground">
                      Adicionar serviço
                    </p>
                    <div className="mt-2 grid gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]">
                      <select
                        aria-label="Serviço"
                        value={addServiceId}
                        onChange={(event) => setAddServiceId(event.target.value)}
                        disabled={isOptionsLoading || addItem.isPending}
                        className="min-h-[44px] rounded-full border border-border/60 bg-card px-3 text-sm outline-none focus-visible:border-primary/30 focus-visible:ring-2 focus-visible:ring-primary/20"
                      >
                        <option value="">Selecione o serviço...</option>
                        {(servicesQuery.data?.services ?? []).map((service) => (
                          <option key={service.id} value={String(service.id)}>
                            {service.name}
                          </option>
                        ))}
                      </select>
                      <select
                        aria-label="Atendente"
                        value={addEmployeeId}
                        onChange={(event) => setAddEmployeeId(event.target.value)}
                        disabled={isOptionsLoading || addItem.isPending}
                        className="min-h-[44px] rounded-full border border-border/60 bg-card px-3 text-sm outline-none focus-visible:border-primary/30 focus-visible:ring-2 focus-visible:ring-primary/20"
                      >
                        <option value="">Atendente...</option>
                        {(employeesQuery.data?.employees ?? []).map((employee) => (
                          <option key={employee.id} value={String(employee.id)}>
                            {employee.name}
                          </option>
                        ))}
                      </select>
                      <Button
                        type="button"
                        variant="outline"
                        className="min-h-[44px] justify-center rounded-full"
                        onClick={handleAddService}
                        disabled={isOptionsLoading || addItem.isPending}
                      >
                        <Plus className="size-4" />
                        {addItem.isPending ? "Adicionando..." : "Adicionar"}
                      </Button>
                    </div>
                    {addError ? <p className="mt-2 text-sm text-destructive">{addError}</p> : null}
                  </div>

                  <div className="mt-4 flex items-center justify-between gap-3 border-t border-dashed border-border pt-4">
                    <span className="text-sm font-semibold">Total da comanda</span>
                    <span className="text-lg font-semibold text-primary">{formatCurrency(totalAmount)}</span>
                  </div>
                </section>
              </div>

              <section className="rounded-2xl border border-border/60 bg-card p-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <h3 className="text-sm font-semibold text-foreground">Pagamentos</h3>
                  <Button
                    type="button"
                    variant="ghost"
                    className="min-h-[44px] justify-center rounded-full"
                    onClick={addPayment}
                  >
                    <Plus className="size-4" />
                    Adicionar
                  </Button>
                </div>

                <div className="mt-4 space-y-3">
                  {payments.map((payment, index) => (
                    <div
                      key={`${payment.method}-${index}`}
                      className="rounded-2xl border border-border/60 bg-card p-3"
                    >
                      <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)_auto]">
                        <label className="sr-only" htmlFor={`payment-method-${index}`}>
                          Forma de pagamento {index + 1}
                        </label>
                        <select
                          id={`payment-method-${index}`}
                          value={payment.method}
                          onChange={(event) => updatePaymentMethod(index, event.target.value as PaymentMethod)}
                          className="min-h-[44px] rounded-full border border-border/60 bg-card px-3 text-sm outline-none focus-visible:border-primary/30 focus-visible:ring-2 focus-visible:ring-primary/20"
                        >
                          {PAYMENT_METHODS.map((method) => (
                            <option key={method} value={method}>
                              {method}
                            </option>
                          ))}
                        </select>

                        <div className="relative min-w-0">
                          <label className="sr-only" htmlFor={`payment-amount-${index}`}>
                            Valor do pagamento {index + 1}
                          </label>
                          <input
                            id={`payment-amount-${index}`}
                            type="text"
                            inputMode="decimal"
                            placeholder="0,00"
                            value={inputValues[index] ?? ""}
                            onChange={(event) => updatePaymentAmount(index, event.target.value)}
                            className="min-h-[44px] w-full rounded-full border border-border/60 bg-card px-3 pr-20 text-sm outline-none focus-visible:border-primary/30 focus-visible:ring-2 focus-visible:ring-primary/20"
                          />
                          <button
                            type="button"
                            onClick={() => fillRemaining(index)}
                            className="absolute right-0 top-1/2 min-h-[44px] -translate-y-1/2 rounded-full bg-primary/10 px-3 text-xs font-semibold text-primary transition-colors hover:bg-primary/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/20"
                          >
                            Restante
                          </button>
                        </div>

                        {payments.length > 1 ? (
                          <button
                            type="button"
                            onClick={() => removePayment(index)}
                            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-destructive/20"
                            aria-label="Remover pagamento"
                          >
                            <Trash2 className="size-4" />
                          </button>
                        ) : null}
                      </div>
                    </div>
                  ))}
                </div>

                <div className="mt-4 space-y-2 rounded-2xl border border-border/60 bg-card p-4 text-sm">
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-muted-foreground">Total pago</span>
                    <span className="font-semibold tabular-nums">{formatCurrency(totalPaid)}</span>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-muted-foreground">Restante</span>
                    <span className={remaining > 0 ? "font-semibold text-destructive" : "font-semibold text-emerald-700"}>
                      {formatCurrency(remaining)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-muted-foreground">Troco</span>
                    <span className="font-semibold text-emerald-700 tabular-nums">{formatCurrency(change)}</span>
                  </div>
                </div>

                {error ? <p className="mt-3 text-sm text-destructive">{error}</p> : null}
              </section>
            </div>
          ) : null}
        </div>

        <div className="flex flex-col-reverse gap-2 border-t border-border/60 bg-card px-4 py-4 shadow-[0_-4px_10px_-4px_rgba(0,0,0,0.05)] sm:flex-row sm:justify-end sm:px-5">
          <Button
            type="button"
            variant="ghost"
            className="min-h-[44px] rounded-full"
            onClick={() => onOpenChange(false)}
          >
            Cancelar
          </Button>
          <Button
            type="button"
            className="min-h-[44px] rounded-full"
            disabled={!canConfirm}
            onClick={handleSubmit}
          >
            {closeCommand.isPending ? "Fechando..." : "Confirmar pagamento"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
