"use client";

import { useEffect, useMemo, useState } from "react";

import { DetailPopupActions } from "@/components/shared/detail-popup-actions";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { hasDraftChanges, type DetailPopupMode } from "@/lib/detail-popup-edit-state";

import { useUpdateService } from "../hooks/use-update-service";
import type { ServiceItem, UpdateServicePayload } from "../types";

type ServiceDetailsContentProps = {
  service: ServiceItem;
  canEdit: boolean;
  onDirtyChange: (dirty: boolean) => void;
  onClose: () => void;
  onSaved: () => void;
};

type ServiceDraft = {
  price: string;
  commissionRate: string;
  active: boolean;
};

function formatCurrency(value: number): string {
  return value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function formatDate(isoString: string): string {
  return new Date(isoString).toLocaleDateString("pt-BR", {
    timeZone: "America/Sao_Paulo",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

function getUpdateServiceErrorMessage(errorCode?: string): string {
  switch (errorCode) {
    case "validation_error":
      return "Campos inválidos. Revise preço, comissão e status.";
    case "forbidden":
      return "Apenas administradores podem editar serviços.";
    case "unauthorized":
      return "Faça login novamente para editar serviços.";
    case "not_found":
      return "Serviço não encontrado.";
    default:
      return "Não foi possível atualizar o serviço.";
  }
}

function getInitialDraft(service: ServiceItem): ServiceDraft {
  return {
    price: String(service.price),
    commissionRate: String(service.commission_plus),
    active: service.active,
  };
}

export function ServiceDetailsContent({
  service,
  canEdit,
  onDirtyChange,
  onClose,
  onSaved,
}: ServiceDetailsContentProps) {
  const [mode, setMode] = useState<DetailPopupMode>("view");
  const [draft, setDraft] = useState<ServiceDraft>(() => getInitialDraft(service));
  const [error, setError] = useState<string | null>(null);
  const updateService = useUpdateService();

  const initialDraft = useMemo(() => getInitialDraft(service), [service]);
  const isDirty = mode === "edit" && hasDraftChanges(initialDraft, draft);

  useEffect(() => {
    onDirtyChange(isDirty);
  }, [isDirty, onDirtyChange]);

  useEffect(() => {
    setMode("view");
    setDraft(getInitialDraft(service));
    setError(null);
    onDirtyChange(false);
  }, [service, onDirtyChange]);

  function setField<K extends keyof ServiceDraft>(field: K, value: ServiceDraft[K]) {
    setDraft((prev) => ({ ...prev, [field]: value }));
  }

  function startEdit() {
    if (!canEdit) return;
    setMode("edit");
    setError(null);
  }

  function cancelEdit() {
    setDraft(initialDraft);
    setMode("view");
    setError(null);
    onDirtyChange(false);
  }

  function save() {
    const price = Number(draft.price.replace(",", "."));
    const commissionRate = Number(draft.commissionRate.replace(",", "."));

    if (!Number.isFinite(price) || price <= 0) {
      setError("Preço inválido. Use um valor maior que zero.");
      return;
    }

    if (!Number.isFinite(commissionRate) || commissionRate < 0 || commissionRate > 100) {
      setError("Comissão inválida. Use um valor entre 0 e 100.");
      return;
    }

    const payload: UpdateServicePayload = {};
    if (price !== Number(initialDraft.price)) payload.price = price;
    if (commissionRate !== Number(initialDraft.commissionRate)) {
      payload.commission_plus = commissionRate;
    }
    if (draft.active !== initialDraft.active) payload.active = draft.active;

    if (Object.keys(payload).length === 0) {
      setError("Altere ao menos um campo antes de salvar.");
      return;
    }

    setError(null);
    updateService.mutate(
      { id: service.id, payload },
      {
        onSuccess: () => {
          onDirtyChange(false);
          onSaved();
        },
        onError: (mutationError) => {
          setError(
            getUpdateServiceErrorMessage(
              mutationError instanceof Error ? mutationError.message : undefined
            )
          );
        },
      }
    );
  }

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-border/60 p-4">
        <div className="flex flex-wrap items-start gap-2">
          <div className="min-w-[180px] flex-1">
            <p className="text-lg font-semibold">{service.name}</p>
            <p className="text-sm text-muted-foreground">
              {service.description || "Sem descrição"}
            </p>
          </div>
          <span
            className={`rounded-full px-2 py-1 text-xs font-semibold ${
              service.active ? "bg-primary/10 text-primary" : "bg-destructive/10 text-destructive"
            }`}
          >
            {service.active ? "Ativo" : "Inativo"}
          </span>
        </div>
      </div>

      {mode === "view" ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-border/60 p-3">
            <p className="text-xs text-muted-foreground">Preço</p>
            <p className="text-base font-semibold tabular-nums">{formatCurrency(service.price)}</p>
          </div>
          <div className="rounded-xl border border-border/60 p-3">
            <p className="text-xs text-muted-foreground">Comissão</p>
            <p className="text-base font-semibold tabular-nums">{service.commission_plus}%</p>
          </div>
          <div className="rounded-xl border border-border/60 p-3">
            <p className="text-xs text-muted-foreground">Duração</p>
            <p className="text-base font-semibold">{service.duration_minutes} min</p>
          </div>
          <div className="rounded-xl border border-border/60 p-3">
            <p className="text-xs text-muted-foreground">Categoria</p>
            <p className="text-base font-semibold">{service.category?.name ?? "Sem categoria"}</p>
          </div>
          <div className="rounded-xl border border-border/60 p-3 sm:col-span-2">
            <p className="text-xs text-muted-foreground">Criado em</p>
            <p className="text-sm">{formatDate(service.created_at)}</p>
          </div>
        </div>
      ) : (
        <div className="grid gap-3">
          <div className="space-y-1.5">
            <Label htmlFor={`service-edit-price-${service.id}`}>Preço *</Label>
            <Input
              id={`service-edit-price-${service.id}`}
              type="number"
              min={0.01}
              step={0.01}
              inputMode="decimal"
              value={draft.price}
              onChange={(event) => setField("price", event.target.value)}
              placeholder="150.00"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor={`service-edit-commission-${service.id}`}>Comissão (%) *</Label>
            <Input
              id={`service-edit-commission-${service.id}`}
              type="number"
              min={0}
              max={100}
              step={0.01}
              inputMode="decimal"
              value={draft.commissionRate}
              onChange={(event) => setField("commissionRate", event.target.value)}
              placeholder="30.00"
            />
          </div>
          <label
            htmlFor={`service-edit-active-${service.id}`}
            className="flex h-11 items-center gap-2 rounded-xl border border-border/60 px-3 text-sm"
          >
            <input
              id={`service-edit-active-${service.id}`}
              type="checkbox"
              checked={draft.active}
              onChange={(event) => setField("active", event.target.checked)}
              className="size-4 rounded border-border"
            />
            Serviço ativo
          </label>
        </div>
      )}

      {error && <p className="text-xs text-destructive">{error}</p>}

      <DetailPopupActions
        mode={mode}
        canEdit={canEdit}
        isSaving={updateService.isPending}
        onClose={onClose}
        onEdit={startEdit}
        onCancelEdit={cancelEdit}
        onSave={save}
        permissionMessage="Você não tem permissão para editar este serviço."
      />
    </div>
  );
}
