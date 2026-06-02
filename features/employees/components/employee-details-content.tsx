"use client";

import { CircleDollarSign, Users } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { DetailPopupActions } from "@/components/shared/detail-popup-actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { hasDraftChanges, type DetailPopupMode } from "@/lib/detail-popup-edit-state";
import { maskPhone } from "@/lib/format-phone";

import { useUpdateEmployee } from "../hooks/use-update-employee";
import type { Employee, UpdateEmployeePayload } from "../types";

type EmployeeDetailsContentProps = {
  employee: Employee;
  canEdit: boolean;
  onDirtyChange: (dirty: boolean) => void;
  onClose: () => void;
  onSaved: () => void;
};

type EmployeeDraft = {
  name: string;
  email: string;
  phone: string;
  user_id: number | undefined;
  commission_rate: number;
};

const PHONE_REGEX = /^\(?[1-9]{2}\)?\s?[2-9]\d{3,4}-?\d{4}$/;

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

function getInitialDraft(employee: Employee): EmployeeDraft {
  return {
    name: employee.name,
    email: employee.email ?? "",
    phone: employee.phone ?? "",
    user_id: undefined,
    commission_rate: employee.commission_rate ?? 0,
  };
}

function getUpdateEmployeeErrorMessage(errorCode?: string): string {
  switch (errorCode) {
    case "duplicate_email":
      return "Este e-mail já está em uso por outro colaborador.";
    case "duplicate_user":
      return "Este usuário já está vinculado a outro colaborador.";
    case "user_not_found":
      return "Usuário não encontrado.";
    case "validation_error":
      return "Revise os campos e tente novamente.";
    case "not_found":
      return "Colaborador não encontrado. Atualize a lista e tente novamente.";
    case "forbidden":
    case "unauthorized":
      return "Você não tem permissão para editar este colaborador.";
    default:
      return "Não foi possível salvar as alterações.";
  }
}

export function EmployeeDetailsContent({
  employee,
  canEdit,
  onDirtyChange,
  onClose,
  onSaved,
}: EmployeeDetailsContentProps) {
  const [mode, setMode] = useState<DetailPopupMode>("view");
  const [draft, setDraft] = useState<EmployeeDraft>(() => getInitialDraft(employee));
  const [error, setError] = useState<string | null>(null);
  const updateEmployee = useUpdateEmployee();

  const initialDraft = useMemo(() => getInitialDraft(employee), [employee]);
  const isDirty = mode === "edit" && hasDraftChanges(initialDraft, draft);

  useEffect(() => {
    onDirtyChange(isDirty);
  }, [isDirty, onDirtyChange]);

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

  function setField<K extends keyof EmployeeDraft>(field: K, value: EmployeeDraft[K]) {
    setDraft((prev) => ({ ...prev, [field]: value }));
  }

  function save() {
    const trimmedName = draft.name.trim();
    const trimmedEmail = draft.email.trim();
    const trimmedPhone = draft.phone.trim();

    if (trimmedName.length < 3 || trimmedName.length > 255) {
      setError("Nome inválido. Use entre 3 e 255 caracteres.");
      return;
    }

    if (trimmedEmail.length > 0 && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError("E-mail inválido.");
      return;
    }

    if (trimmedPhone.length > 0 && !PHONE_REGEX.test(trimmedPhone)) {
      setError("Telefone inválido.");
      return;
    }

    const payload: UpdateEmployeePayload = {};
    if (trimmedName !== initialDraft.name) payload.name = trimmedName;
    if (trimmedEmail !== initialDraft.email && trimmedEmail.length > 0) payload.email = trimmedEmail;
    if (trimmedPhone !== initialDraft.phone && trimmedPhone.length > 0) payload.phone = trimmedPhone;
    if (draft.commission_rate !== initialDraft.commission_rate) payload.commission_rate = draft.commission_rate;
    if (draft.user_id !== initialDraft.user_id && draft.user_id) payload.user_id = draft.user_id;

    if (Object.keys(payload).length === 0) {
      setError("Altere ao menos um campo antes de salvar.");
      return;
    }

    setError(null);
    updateEmployee.mutate(
      { id: employee.id, payload },
      {
        onSuccess: () => {
          onDirtyChange(false);
          onSaved();
        },
        onError: (mutationError) => {
          setError(
            getUpdateEmployeeErrorMessage(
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
        <p className="text-lg font-semibold">{employee.name}</p>
        <p className="text-sm text-muted-foreground">
          {[employee.email, employee.phone].filter(Boolean).join(" · ") || "Sem contato"}
        </p>
      </div>

      {mode === "view" ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
          <div className="rounded-xl border border-border/60 p-3">
            <p className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
              <Users className="size-3.5" />
              Total de serviços
            </p>
            <p className="text-base font-semibold tabular-nums">{employee.total_services}</p>
          </div>
          <div className="rounded-xl border border-border/60 p-3">
            <p className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
              <CircleDollarSign className="size-3.5" />
              Comissões
            </p>
            <p className="text-base font-semibold tabular-nums">
              {formatCurrency(employee.total_commissions)}
            </p>
          </div>
          <div className="rounded-xl border border-border/60 p-3">
            <p className="text-xs text-muted-foreground">Desde</p>
            <p className="text-base font-semibold">{formatDate(employee.created_at)}</p>
          </div>
          <div className="rounded-xl border border-border/60 p-3">
            <p className="text-xs text-muted-foreground">Comissão padrão</p>
            <p className="text-base font-semibold tabular-nums">{employee.commission_rate}%</p>
          </div>
        </div>
      ) : (
        <div className="grid gap-3">
          <div className="space-y-1.5">
            <Label htmlFor={`employee-edit-name-${employee.id}`}>Nome *</Label>
            <Input
              id={`employee-edit-name-${employee.id}`}
              value={draft.name}
              onChange={(event) => setField("name", event.target.value)}
              placeholder="Nome completo"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor={`employee-edit-email-${employee.id}`}>E-mail</Label>
            <Input
              id={`employee-edit-email-${employee.id}`}
              value={draft.email}
              onChange={(event) => setField("email", event.target.value)}
              placeholder="email@exemplo.com"
              type="email"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor={`employee-edit-phone-${employee.id}`}>Telefone</Label>
            <Input
              id={`employee-edit-phone-${employee.id}`}
              type="tel"
              inputMode="tel"
              value={draft.phone}
              onChange={(event) => setField("phone", maskPhone(event.target.value))}
              placeholder="(11) 99999-8888"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor={`employee-edit-user-id-${employee.id}`}>ID do Usuário (opcional)</Label>
            <Input
              id={`employee-edit-user-id-${employee.id}`}
              type="number"
              inputMode="numeric"
              min={1}
              step={1}
              placeholder="Ex.: 5"
              value={draft.user_id ?? ""}
              onChange={(event) => {
                const value = event.target.value;
                setField("user_id", value ? Number(value) : undefined);
              }}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor={`employee-edit-commission-${employee.id}`}>Comissão padrão (%)</Label>
            <Input
              id={`employee-edit-commission-${employee.id}`}
              type="number"
              min={0}
              max={100}
              step={0.01}
              inputMode="decimal"
              value={draft.commission_rate}
              onChange={(event) => setField("commission_rate", Number(event.target.value))}
            />
          </div>
        </div>
      )}

      {error && <p className="text-xs text-destructive">{error}</p>}

      {canEdit ? (
        <DetailPopupActions
          mode={mode}
          canEdit={canEdit}
          isSaving={updateEmployee.isPending}
          onClose={onClose}
          onEdit={startEdit}
          onCancelEdit={cancelEdit}
          onSave={save}
        />
      ) : (
        <div className="flex justify-end pt-4">
          <Button type="button" variant="ghost" onClick={onClose}>
            Fechar
          </Button>
        </div>
      )}
    </div>
  );
}
