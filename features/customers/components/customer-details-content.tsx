"use client";

import { Cake, CircleDollarSign, Clock, Users } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { DetailPopupActions } from "@/components/shared/detail-popup-actions";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { hasDraftChanges, type DetailPopupMode } from "@/lib/detail-popup-edit-state";
import { maskPhone } from "@/lib/format-phone";

import { formatBirthday, maskBirthday, parseBirthdayInput } from "../birthday";
import { useUpdateCustomer } from "../hooks/use-update-customer";
import type { Customer, CustomerPreferences, UpdateCustomerPayload } from "../types";

type CustomerDetailsContentProps = {
  customer: Customer;
  canEdit: boolean;
  canViewFinancials: boolean;
  onDirtyChange: (dirty: boolean) => void;
  onClose: () => void;
  onSaved: () => void;
};

type CustomerDraft = {
  name: string;
  email: string;
  phone: string;
  birthday: string;
  notes: string;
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

function getUpdateCustomerErrorMessage(errorCode?: string): string {
  switch (errorCode) {
    case "duplicate_email":
      return "Este e-mail já está cadastrado.";
    case "validation_error":
      return "Revise os campos e tente novamente.";
    case "not_found":
      return "Cliente não encontrado. Atualize a lista e tente novamente.";
    case "forbidden":
    case "unauthorized":
      return "Você não tem permissão para editar este cliente.";
    default:
      return "Não foi possível salvar as alterações.";
  }
}

function getInitialDraft(customer: Customer): CustomerDraft {
  return {
    name: customer.name,
    email: customer.email ?? "",
    phone: customer.phone ?? "",
    birthday: formatBirthday(customer) ?? "",
    notes: customer.preferences?.notes ?? "",
  };
}

function getPreferencesPayload(
  favoriteServices: number[] | undefined,
  notesValue: string
): CustomerPreferences | null {
  const trimmedNotes = notesValue.trim();
  const hasFavoriteServices = favoriteServices !== undefined;
  const hasNotes = trimmedNotes.length > 0;

  if (!hasFavoriteServices && !hasNotes) {
    return null;
  }

  return {
    ...(hasFavoriteServices ? { favorite_services: favoriteServices } : {}),
    notes: hasNotes ? trimmedNotes : null,
  };
}

export function CustomerDetailsContent({
  customer,
  canEdit,
  canViewFinancials,
  onDirtyChange,
  onClose,
  onSaved,
}: CustomerDetailsContentProps) {
  const [mode, setMode] = useState<DetailPopupMode>("view");
  const [draft, setDraft] = useState<CustomerDraft>(() => getInitialDraft(customer));
  const [error, setError] = useState<string | null>(null);
  const updateCustomer = useUpdateCustomer();

  const initialDraft = useMemo(() => getInitialDraft(customer), [customer]);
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

  function setField<K extends keyof CustomerDraft>(field: K, value: CustomerDraft[K]) {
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

    if (parseBirthdayInput(draft.birthday) === null) {
      setError("Aniversário inválido. Use dd/mm/aaaa ou dd/mm.");
      return;
    }

    const payload: UpdateCustomerPayload = {
      name: trimmedName,
      email: trimmedEmail.length > 0 ? trimmedEmail : null,
      phone: trimmedPhone.length > 0 ? trimmedPhone : null,
      birthday: draft.birthday.trim().length > 0 ? draft.birthday.trim() : null,
      preferences: getPreferencesPayload(customer.preferences?.favorite_services, draft.notes),
    };

    setError(null);
    updateCustomer.mutate(
      { id: customer.id, payload },
      {
        onSuccess: () => {
          onDirtyChange(false);
          onSaved();
        },
        onError: (mutationError) => {
          setError(
            getUpdateCustomerErrorMessage(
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
        <p className="text-lg font-semibold">{customer.name}</p>
        <p className="text-sm text-muted-foreground">
          {[customer.email, customer.phone].filter(Boolean).join(" · ") || "Sem contato"}
        </p>
      </div>

      {mode === "view" ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-border/60 p-3">
            <p className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
              <Users className="size-3.5" />
              Atendimentos
            </p>
            <p className="text-base font-semibold tabular-nums">{customer.total_appointments}</p>
          </div>
          {canViewFinancials ? (
            <div className="rounded-xl border border-border/60 p-3">
              <p className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                <CircleDollarSign className="size-3.5" />
                Total gasto
              </p>
              <p className="text-base font-semibold tabular-nums">
                {formatCurrency(customer.total_spent)}
              </p>
            </div>
          ) : null}
          <div className="rounded-xl border border-border/60 p-3">
            <p className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
              <Clock className="size-3.5" />
              Último atendimento
            </p>
            <p className="text-base font-semibold">
              {customer.last_appointment ? formatDate(customer.last_appointment) : "—"}
            </p>
          </div>
          <div className="rounded-xl border border-border/60 p-3 sm:col-span-3">
            <p className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
              <Cake className="size-3.5" />
              Aniversário
            </p>
            <p className="text-sm font-medium">{formatBirthday(customer) ?? "Não informado."}</p>
          </div>
          <div className="rounded-xl border border-border/60 p-3 sm:col-span-3">
            <p className="text-xs text-muted-foreground">Observações</p>
            <p className="text-sm">{customer.preferences?.notes || "Sem observações."}</p>
          </div>
        </div>
      ) : (
        <div className="grid gap-3">
          <div className="space-y-1.5">
            <Label htmlFor={`customer-edit-name-${customer.id}`}>Nome *</Label>
            <Input
              id={`customer-edit-name-${customer.id}`}
              value={draft.name}
              onChange={(event) => setField("name", event.target.value)}
              placeholder="Nome completo"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor={`customer-edit-email-${customer.id}`}>E-mail</Label>
            <Input
              id={`customer-edit-email-${customer.id}`}
              value={draft.email}
              onChange={(event) => setField("email", event.target.value)}
              placeholder="email@exemplo.com"
              type="email"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor={`customer-edit-phone-${customer.id}`}>Telefone</Label>
            <Input
              id={`customer-edit-phone-${customer.id}`}
              type="tel"
              inputMode="tel"
              value={draft.phone}
              onChange={(event) => setField("phone", maskPhone(event.target.value))}
              placeholder="(11) 99999-8888"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor={`customer-edit-birthday-${customer.id}`}>Aniversário</Label>
            <Input
              id={`customer-edit-birthday-${customer.id}`}
              value={draft.birthday}
              onChange={(event) => setField("birthday", maskBirthday(event.target.value))}
              placeholder="dd/mm/aaaa ou dd/mm"
              inputMode="numeric"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor={`customer-edit-notes-${customer.id}`}>Observações</Label>
            <Input
              id={`customer-edit-notes-${customer.id}`}
              value={draft.notes}
              onChange={(event) => setField("notes", event.target.value)}
              placeholder="Ex.: prefere atendimento à tarde"
            />
          </div>
        </div>
      )}

      {error && <p className="text-xs text-destructive">{error}</p>}

      <DetailPopupActions
        mode={mode}
        canEdit={canEdit}
        isSaving={updateCustomer.isPending}
        onClose={onClose}
        onEdit={startEdit}
        onCancelEdit={cancelEdit}
        onSave={save}
        permissionMessage="Você não tem permissão para editar este cliente."
      />
    </div>
  );
}
