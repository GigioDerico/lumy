"use client";

import { useState, useRef, useEffect } from "react";
import type { ServiceItem } from "@/features/services/types";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useMutation } from "@tanstack/react-query";
import { format, parseISO } from "date-fns";
import { ptBR } from "date-fns/locale";
import { ChevronRight, Lock, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { useEmployeeOptions } from "@/features/appointments";
import { useServices } from "@/features/services";

import { useDeleteComanda } from "../hooks/use-delete-comanda";
import { useUpdateComandaStatus } from "../hooks/use-update-comanda-status";
import type { ComandaKanbanStatus } from "../types";
import { FecharComandaDialog } from "./fechar-comanda-dialog";

function formatCurrency(centavos: number) {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(
    centavos / 100
  );
}

const STATUS_LABELS: Record<string, string> = {
  em_aberto: "Aberta",
  em_atendimento: "Em Atendimento",
  finalizada: "Fechada",
};

const STATUS_COLORS: Record<string, string> = {
  em_aberto: "bg-blue-100 text-blue-700",
  em_atendimento: "bg-amber-100 text-amber-700",
  finalizada: "bg-emerald-100 text-emerald-700",
};

const NEXT_STATUS: Record<ComandaKanbanStatus, ComandaKanbanStatus | null> = {
  em_aberto: "em_atendimento",
  em_atendimento: "finalizada",
  finalizada: null,
};

const NEXT_STATUS_LABEL: Record<ComandaKanbanStatus, string> = {
  em_aberto: "Iniciar Atendimento",
  em_atendimento: "Fechar Comanda",
  finalizada: "",
};

type ComandaDetail = {
  id: string;
  public_id: number;
  status: string;
  open_time: string;
  total_amount: number;
  appointment_id: string | null;
  customers: { id: string; name: string; phone: string | null } | null;
  cashier_ticket_items: Array<{
    id: string;
    price: number;
    services: { id: string; name: string; public_id: number } | null;
    employees: { id: string; name: string; public_id: number } | null;
  }>;
};

async function fetchComandaDetail(id: string): Promise<ComandaDetail> {
  const res = await fetch(`/api/comandas/${id}`);
  if (!res.ok) throw new Error("Erro ao carregar comanda");
  return res.json() as Promise<ComandaDetail>;
}

interface ComandaDetailDialogProps {
  comandaId: string | null;
  onClose: () => void;
  viewerRole?: "admin" | "professional" | "receptionist" | null;
  viewerEmployeeId?: number | null;
}

export function ComandaDetailDialog({
  comandaId,
  onClose,
  viewerRole,
  viewerEmployeeId,
}: ComandaDetailDialogProps) {
  const [isOpen, setIsOpen] = useState(Boolean(comandaId));

  // form de adicionar serviço
  const [addServiceItem, setAddServiceItem] = useState<ServiceItem | null>(null);
  const [addServiceQuery, setAddServiceQuery] = useState("");
  const [addServiceDropdownOpen, setAddServiceDropdownOpen] = useState(false);
  const addServiceRef = useRef<HTMLDivElement>(null);
  const [addEmployeeId, setAddEmployeeId] = useState("");
  const [addError, setAddError] = useState("");
  const [showPaymentDialog, setShowPaymentDialog] = useState(false);

  const queryClient = useQueryClient();

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (addServiceRef.current && !addServiceRef.current.contains(e.target as Node)) {
        setAddServiceDropdownOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);
  const updateStatus = useUpdateComandaStatus();
  const deleteComanda = useDeleteComanda();
  const canDelete = viewerRole === "admin" || viewerRole === "receptionist";
  const isProfessional = viewerRole === "professional";
  // Profissional não fecha comanda; só remove serviço que ele mesmo executou.
  const canClose = !isProfessional;
  const canRemoveItem = (item: { employees: { public_id: number } | null }) =>
    !isProfessional || item.employees?.public_id === viewerEmployeeId;
  const servicesQuery = useServices({ page: 1, limit: 500 });
  const employeesQuery = useEmployeeOptions();

  const { data, isLoading, error: queryError } = useQuery({
    queryKey: ["comanda-detail", comandaId],
    queryFn: () => fetchComandaDetail(comandaId!),
    enabled: Boolean(comandaId),
  });

  const addItem = useMutation({
    mutationFn: async ({ servicePublicId, employeePublicId }: { servicePublicId: number; employeePublicId: number }) => {
      const res = await fetch(`/api/comandas/${comandaId}/items`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ servicePublicId, employeePublicId }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({ error: "unknown_error" }));
        throw new Error((err as { error?: string }).error ?? `HTTP ${res.status}`);
      }
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["comanda-detail", comandaId] });
      void queryClient.invalidateQueries({ queryKey: ["comandas", "board"] });
      setAddServiceItem(null);
      setAddServiceQuery("");
      setAddEmployeeId("");
      setAddError("");
      toast.success("Serviço adicionado.");
    },
    onError: (err: Error) => {
      const msgs: Record<string, string> = {
        comanda_finalizada: "Comanda fechada não pode ser editada",
        service_not_found: "Serviço não encontrado",
        employee_not_found: "Profissional não encontrado",
      };
      setAddError(msgs[err.message] ?? "Erro ao adicionar serviço");
    },
  });

  const removeItem = useMutation({
    mutationFn: async (itemId: string) => {
      const res = await fetch(`/api/comandas/${comandaId}/items?itemId=${itemId}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({ error: "unknown_error" }));
        throw new Error((err as { error?: string }).error ?? `HTTP ${res.status}`);
      }
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["comanda-detail", comandaId] });
      void queryClient.invalidateQueries({ queryKey: ["comandas", "board"] });
      toast.success("Serviço removido.");
    },
    onError: () => toast.error("Erro ao remover serviço"),
  });

  function handleClose() {
    setIsOpen(false);
    onClose();
  }

  function handleAdvanceStatus() {
    if (!data || !comandaId) return;
    const nextStatus = NEXT_STATUS[data.status as ComandaKanbanStatus];
    if (!nextStatus) return;

    // Se for fechar comanda, abre o dialog de pagamento
    if (nextStatus === "finalizada") {
      setShowPaymentDialog(true);
      return;
    }

    updateStatus.mutate(
      { comandaId, status: nextStatus },
      { onSuccess: handleClose }
    );
  }

  function handleAddService() {
    setAddError("");
    if (!addServiceItem) { setAddError("Selecione um serviço."); return; }
    if (!addEmployeeId) { setAddError("Selecione um profissional."); return; }
    addItem.mutate({
      servicePublicId: addServiceItem.id,
      employeePublicId: Number(addEmployeeId),
    });
  }

  const cmdNumber = data ? `CMD-${data.public_id.toString().padStart(4, "0")}` : "";
  const isFinalizada = data?.status === "finalizada";
  const currentStatus = data?.status as ComandaKanbanStatus | undefined;
  const nextStatusValue = currentStatus ? NEXT_STATUS[currentStatus] : null;
  // Profissional não pode fechar (avançar para finalizada).
  const nextAction =
    currentStatus && !(nextStatusValue === "finalizada" && !canClose)
      ? NEXT_STATUS_LABEL[currentStatus]
      : null;
  const isOptionsLoading = servicesQuery.isLoading || employeesQuery.isLoading;

  return (
    <>
    <Dialog open={isOpen} onOpenChange={(open) => !open && handleClose()}>
      <DialogContent className="flex max-h-[90vh] flex-col sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 font-mono text-base">
            {cmdNumber || "Comanda"}
            {data && (
              <span
                className={`rounded-full px-2 py-0.5 text-xs font-normal font-sans ${STATUS_COLORS[data.status] ?? "bg-muted text-muted-foreground"}`}
              >
                {STATUS_LABELS[data.status] ?? data.status}
              </span>
            )}
          </DialogTitle>
        </DialogHeader>

        {/* Conteúdo scrollável */}
        <div className="flex-1 overflow-y-auto space-y-4 py-1 pr-1">
          {isLoading && (
            <div className="space-y-3 py-4">
              <div className="h-4 w-3/4 animate-pulse rounded bg-muted" />
              <div className="h-4 w-1/2 animate-pulse rounded bg-muted" />
              <div className="h-20 animate-pulse rounded bg-muted" />
            </div>
          )}

          {queryError && (
            <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-4">
              <p className="text-sm font-medium text-destructive">Erro ao carregar comanda</p>
              <p className="mt-0.5 text-xs text-destructive/80">{queryError.message}</p>
            </div>
          )}

          {data && (
            <>
              {/* Cliente */}
              <div className="rounded-lg border border-border bg-muted/30 p-3 space-y-0.5">
                <p className="text-xs text-muted-foreground">Cliente</p>
                <p className="text-sm font-semibold">
                  {data.customers?.name ?? "Não informado"}
                </p>
                {data.customers?.phone && (
                  <p className="text-xs text-muted-foreground">{data.customers.phone}</p>
                )}
              </div>

              {/* Abertura */}
              <div className="rounded-lg border border-border bg-muted/30 p-3 space-y-0.5">
                <p className="text-xs text-muted-foreground">Abertura</p>
                <p className="text-sm">
                  {format(parseISO(data.open_time), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR })}
                </p>
              </div>

              {/* Serviços */}
              <div className="rounded-lg border border-border p-3 space-y-2">
                <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                  Serviços
                </p>

                {data.cashier_ticket_items.length === 0 ? (
                  <p className="text-sm text-muted-foreground">Nenhum serviço adicionado</p>
                ) : (
                  <ul className="space-y-1.5">
                    {data.cashier_ticket_items.map((item) => (
                      <li
                        key={item.id}
                        className="flex items-center justify-between text-sm gap-2"
                      >
                        <div className="min-w-0">
                          <span className="font-medium truncate">
                            {item.services?.name ?? "Serviço"}
                          </span>
                          {item.employees && (
                            <span className="ml-2 text-xs text-muted-foreground">
                              · {item.employees.name}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="font-medium">{formatCurrency(item.price)}</span>
                          {!isFinalizada && canRemoveItem(item) && (
                            <button
                              type="button"
                              onClick={() => removeItem.mutate(item.id)}
                              disabled={removeItem.isPending}
                              className="rounded p-1 text-muted-foreground hover:text-destructive disabled:opacity-40"
                              aria-label="Remover serviço"
                            >
                              <Trash2 className="size-3.5" />
                            </button>
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}

                {/* Formulário de adicionar serviço */}
                {!isFinalizada && (
                  <div className="mt-3 space-y-2 border-t border-border pt-3">
                    <p className="text-xs font-medium text-muted-foreground">Adicionar serviço</p>
                    <div className="flex items-end gap-2">
                      <div className="flex-[2] space-y-1">
                        <Label className="text-xs">Serviço</Label>
                        <div ref={addServiceRef} className="relative">
                          <input
                            type="text"
                            value={addServiceQuery}
                            onChange={(e) => {
                              setAddServiceQuery(e.target.value);
                              setAddServiceItem(null);
                              setAddServiceDropdownOpen(true);
                            }}
                            onFocus={() => setAddServiceDropdownOpen(true)}
                            placeholder={servicesQuery.isLoading ? "Carregando..." : "Buscar serviço..."}
                            disabled={isOptionsLoading || addItem.isPending}
                            autoComplete="off"
                            className="h-9 w-full rounded-lg border border-border/80 bg-card px-3 text-sm outline-none placeholder:text-muted-foreground focus-visible:border-primary/30 focus-visible:ring-2 focus-visible:ring-primary/20 disabled:opacity-60"
                          />
                          {addServiceDropdownOpen && !servicesQuery.isLoading && (
                            (() => {
                              const filtered = (servicesQuery.data?.services ?? [])
                                .filter((s) => {
                                  if (!s.active) return false;
                                  if (addServiceQuery.trim() === "") return true;
                                  const norm = (t: string) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
                                  return norm(s.name).includes(norm(addServiceQuery));
                                });
                              return filtered.length > 0 ? (
                                <ul className="absolute bottom-full z-50 mb-1 max-h-44 w-full overflow-y-auto rounded-lg border border-border bg-card shadow-md">
                                  {filtered.map((s) => (
                                    <li key={s.id}>
                                      <button
                                        type="button"
                                        onMouseDown={(e) => {
                                          e.preventDefault();
                                          setAddServiceItem(s);
                                          setAddServiceQuery(s.name);
                                          setAddServiceDropdownOpen(false);
                                        }}
                                        className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-sm hover:bg-muted/60"
                                      >
                                        <span>{s.name}</span>
                                        <span className="shrink-0 text-xs text-muted-foreground">
                                          {s.price.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
                                        </span>
                                      </button>
                                    </li>
                                  ))}
                                </ul>
                              ) : addServiceQuery.trim() !== "" ? (
                                <div className="absolute bottom-full z-50 mb-1 w-full rounded-lg border border-border bg-card px-3 py-2 text-sm text-muted-foreground shadow-md">
                                  Nenhum serviço encontrado.
                                </div>
                              ) : null;
                            })()
                          )}
                        </div>
                      </div>

                      <div className="flex-1 space-y-1">
                        <Label htmlFor="add-employee" className="text-xs">
                          Profissional
                        </Label>
                        <select
                          id="add-employee"
                          value={addEmployeeId}
                          onChange={(e) => setAddEmployeeId(e.target.value)}
                          disabled={isOptionsLoading || addItem.isPending}
                          className="h-9 w-full rounded-lg border border-border/80 bg-card px-3 text-sm outline-none focus-visible:border-primary/30 focus-visible:ring-2 focus-visible:ring-primary/20"
                        >
                          <option value="">Selecione...</option>
                          {(employeesQuery.data?.employees ?? []).map((e) => (
                            <option key={e.id} value={String(e.id)}>
                              {e.name}
                            </option>
                          ))}
                        </select>
                      </div>

                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="min-h-[36px] shrink-0 px-2"
                        disabled={isOptionsLoading || addItem.isPending}
                        onClick={handleAddService}
                        aria-label="Adicionar serviço"
                      >
                        {addItem.isPending ? "..." : <Plus className="size-4" />}
                      </Button>
                    </div>

                    {addError && (
                      <p className="text-xs text-destructive">{addError}</p>
                    )}
                  </div>
                )}
              </div>

              {/* Total */}
              <div className="flex items-center justify-between rounded-lg border border-border bg-primary/5 px-3 py-2">
                <span className="text-sm font-medium">Total</span>
                <span className="text-base font-bold text-primary">
                  {formatCurrency(data.total_amount)}
                </span>
              </div>

              {isFinalizada && (
                <div className="flex items-center gap-2 rounded-lg bg-muted px-3 py-2">
                  <Lock className="size-3.5 text-muted-foreground" />
                  <p className="text-xs text-muted-foreground">
                    Comanda fechada — somente leitura
                  </p>
                </div>
              )}
            </>
          )}
        </div>

        {/* Rodapé fixo */}
        <div className="flex justify-between gap-2 border-t border-border pt-3">
          <div>
            {isFinalizada && canClose && (
              <Button
                variant="outline"
                size="sm"
                disabled={updateStatus.isPending}
                onClick={() =>
                  updateStatus.mutate(
                    { comandaId: comandaId!, status: "em_aberto" },
                    {
                      onSuccess: () => {
                        void queryClient.invalidateQueries({ queryKey: ["comanda-detail", comandaId] });
                      },
                    }
                  )
                }
              >
                {updateStatus.isPending ? "Reabrindo..." : "Reabrir Comanda"}
              </Button>
            )}
            {canDelete && !isFinalizada && (
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={deleteComanda.isPending}
                    className="gap-1.5 border-destructive/40 text-destructive hover:bg-destructive/10 hover:text-destructive"
                  >
                    <Trash2 className="size-3.5" />
                    Excluir
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Excluir comanda?</AlertDialogTitle>
                    <AlertDialogDescription>
                      A comanda {cmdNumber} será removida do quadro. Esta ação pode ser
                      revertida apenas pelo suporte.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Cancelar</AlertDialogCancel>
                    <AlertDialogAction
                      className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                      onClick={() =>
                        deleteComanda.mutate(comandaId!, { onSuccess: handleClose })
                      }
                    >
                      Excluir
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            )}
          </div>
          <div className="flex gap-2">
            <Button variant="ghost" size="sm" onClick={handleClose}>
              Fechar
            </Button>
            {!isFinalizada && nextAction && (
              <Button
                size="sm"
                disabled={updateStatus.isPending}
                onClick={handleAdvanceStatus}
                className="gap-1.5"
              >
                {nextAction}
                <ChevronRight className="size-3.5" />
              </Button>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>

    {data && (
      <FecharComandaDialog
        comandaId={comandaId!}
        totalAmount={data.total_amount}
        isOpen={showPaymentDialog}
        onClose={() => {
          setShowPaymentDialog(false);
          handleClose();
        }}
      />
    )}
  </>);
}
