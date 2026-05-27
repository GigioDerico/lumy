// features/catalog/services/components/services-page.tsx
"use client";

import { useState } from "react";
import { Plus, Clock, MoreVertical, Search, Filter, X } from "lucide-react";

import { useServices } from "../hooks/use-services";
import { useCategories } from "../../categories/hooks/use-categories";
import { ViewToggle } from "../../shared/components/view-toggle";
import { ActionMenu } from "../../shared/components/action-menu";
import { useCreateService } from "../../../services/hooks/use-create-service";
import { useUpdateService } from "../../../services/hooks/use-update-service";
import { useDeleteService } from "../../../services/hooks/use-delete-service";
import type { ServiceItem } from "../types";
import { EditServiceModal } from "./edit-service-modal";

function formatCurrency(value: number): string {
  return value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function ServiceCard({ service, onToggle, onDelete, onEdit }: { service: ServiceItem; onToggle: () => void; onDelete: () => void; onEdit: () => void }) {
  const badgeClass = service.active
    ? "bg-emerald-50 text-emerald-700"
    : "bg-gray-100 text-gray-600";

  return (
    <div className="relative flex flex-col gap-3 rounded-xl border border-border bg-card p-5 shadow-sm transition-shadow hover:shadow-md">
      <div className="flex items-start justify-between">
        <div className="min-w-0 flex-1">
          <h3 className="text-sm font-semibold text-foreground">{service.name}</h3>
          <p className="text-xs text-muted-foreground">{service.category?.name ?? "Sem categoria"}</p>
        </div>
        <ActionMenu isActive={service.active} onToggleStatus={onToggle} onDelete={onDelete} onEdit={onEdit} />
      </div>

      <div className="flex items-center gap-4 text-sm text-muted-foreground">
        <span className="flex items-center gap-1">
          <Clock className="size-3.5" />
          {service.duration_minutes} min
        </span>
        {service.promotional_price != null ? (
          <span className="flex items-center gap-1.5">
            <span className="text-xs line-through text-muted-foreground">{formatCurrency(service.price)}</span>
            <span className="font-semibold text-rose-600">{formatCurrency(service.promotional_price)}</span>
          </span>
        ) : (
          <span className="font-semibold text-foreground">{formatCurrency(service.price)}</span>
        )}
      </div>

      <span className={`inline-block w-fit rounded-md px-2 py-0.5 text-xs font-medium ${badgeClass}`}>
        {service.active ? "Ativo" : "Inativo"}
      </span>
    </div>
  );
}

function ServiceListItem({ service, onToggle, onDelete, onEdit }: { service: ServiceItem; onToggle: () => void; onDelete: () => void; onEdit: () => void }) {
  const badgeClass = service.active
    ? "bg-emerald-50 text-emerald-700"
    : "bg-gray-100 text-gray-600";

  return (
    <div className="flex items-center gap-4 rounded-xl border border-border bg-card p-4 shadow-sm">
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <h3 className="text-sm font-semibold text-foreground">{service.name}</h3>
          <span className={`inline-block rounded-md px-2 py-0.5 text-xs font-medium ${badgeClass}`}>
            {service.active ? "Ativo" : "Inativo"}
          </span>
        </div>
        <p className="text-xs text-muted-foreground">{service.category?.name ?? "Sem categoria"} · {service.duration_minutes} min</p>
      </div>
      {service.promotional_price != null ? (
        <span className="flex shrink-0 items-center gap-1.5">
          <span className="text-xs line-through text-muted-foreground">{formatCurrency(service.price)}</span>
          <span className="text-sm font-semibold text-rose-600">{formatCurrency(service.promotional_price)}</span>
        </span>
      ) : (
        <span className="shrink-0 text-sm font-semibold">{formatCurrency(service.price)}</span>
      )}
      <ActionMenu isActive={service.active} onToggleStatus={onToggle} onDelete={onDelete} onEdit={onEdit} />
    </div>
  );
}

export function ServicesPage() {
  const [view, setView] = useState<"grid" | "list">("grid");
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [showModal, setShowModal] = useState(false);
  const [editingService, setEditingService] = useState<ServiceItem | null>(null);

  const { data, isLoading } = useServices({
    search: search.trim() || undefined,
    category_id: categoryFilter ? Number(categoryFilter) : undefined,
    limit: 50,
  });

  const { data: categoriesData } = useCategories();
  const services = data?.services ?? [];
  const updateService = useUpdateService();
  const deleteService = useDeleteService();

  function handleToggle(service: ServiceItem) {
    updateService.mutate({ id: service.id, payload: { active: !service.active } });
  }

  function handleDelete(service: ServiceItem) {
    if (!confirm(`Tem certeza que deseja excluir o serviço "${service.name}"?`)) return;
    deleteService.mutate(service.id);
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Serviços</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Gerencie todos os serviços oferecidos pelo salão.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowModal(true)}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
        >
          <Plus className="size-4" />
          Novo Serviço
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4 shadow-sm sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar serviços..."
            className="min-h-[44px] w-full rounded-lg border border-border bg-background pl-10 pr-3 py-2 text-sm"
          />
        </div>
        <div className="flex items-center gap-2">
          <Filter className="size-4 text-muted-foreground" />
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="min-h-[44px] rounded-lg border border-border bg-background px-3 py-2 text-sm"
          >
            <option value="">Todas as categorias</option>
            {(categoriesData?.categories ?? []).map((cat) => (
              <option key={cat.id} value={cat.id}>{cat.name}</option>
            ))}
          </select>
          <ViewToggle view={view} onChange={setView} />
        </div>
      </div>

      {/* Content */}
      {isLoading && (
        <div className={view === "grid" ? "grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3" : "space-y-3"}>
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-28 animate-pulse rounded-xl bg-muted" />
          ))}
        </div>
      )}

      {!isLoading && services.length === 0 && (
        <div className="rounded-xl border border-border bg-card p-8 text-center shadow-sm">
          <p className="text-sm text-muted-foreground">Nenhum serviço encontrado.</p>
        </div>
      )}

      {!isLoading && services.length > 0 && view === "grid" && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {services.map((s) => (
            <ServiceCard key={s.id} service={s} onToggle={() => handleToggle(s)} onDelete={() => handleDelete(s)} onEdit={() => setEditingService(s)} />
          ))}
        </div>
      )}

      {!isLoading && services.length > 0 && view === "list" && (
        <div className="space-y-3">
          {services.map((s) => (
            <ServiceListItem key={s.id} service={s} onToggle={() => handleToggle(s)} onDelete={() => handleDelete(s)} onEdit={() => setEditingService(s)} />
          ))}
        </div>
      )}

      {showModal && <NewServiceModal onClose={() => setShowModal(false)} />}
      {editingService && (
        <EditServiceModal
          service={editingService}
          onClose={() => setEditingService(null)}
        />
      )}
    </div>
  );
}

function NewServiceModal({ onClose }: { onClose: () => void }) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [price, setPrice] = useState("");
  const [promotionalPrice, setPromotionalPrice] = useState("");
  const [duration, setDuration] = useState("");
  const [commissionPlus, setCommissionPlus] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [active, setActive] = useState(true);

  const { data: categoriesData } = useCategories();
  const createService = useCreateService();

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || !price || !duration) return;

    const priceValue = Number(price.replace(",", "."));
    const promoValue = promotionalPrice ? Number(promotionalPrice.replace(",", ".")) : null;
    const durationValue = Number(duration);
    const commissionValue = Number(commissionPlus.replace(",", "."));

    createService.mutate(
      {
        name: name.trim(),
        description: description.trim() || null,
        price: priceValue,
        promotional_price: promoValue,
        duration_minutes: durationValue,
        commission_plus: commissionValue,
        category_id: categoryId ? Number(categoryId) : undefined,
        active,
      },
      {
        onSuccess: () => onClose(),
      }
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-lg rounded-2xl bg-card p-6 shadow-xl">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold text-foreground">Novo Serviço</h2>
            <p className="text-sm text-muted-foreground">Cadastre um novo serviço no catálogo.</p>
          </div>
          <button type="button" onClick={onClose} className="inline-flex size-8 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted">
            <X className="size-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1 block text-sm font-medium">Nome</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ex: Manicure Gel"
              className="min-h-[44px] w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
              required
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium">Descrição</label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Descrição opcional"
              rows={2}
              className="min-h-[60px] w-full rounded-lg border border-border bg-background px-3 py-2 text-sm resize-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-sm font-medium">Preço normal (R$)</label>
              <input
                type="number"
                min={0.01}
                step={0.01}
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                placeholder="150,00"
                className="min-h-[44px] w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
                required
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium">Preço promocional (R$)</label>
              <input
                type="number"
                min={0.01}
                step={0.01}
                value={promotionalPrice}
                onChange={(e) => setPromotionalPrice(e.target.value)}
                placeholder="Opcional"
                className="min-h-[44px] w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-sm font-medium">Duração (min)</label>
              <input
                type="number"
                min={1}
                step={1}
                value={duration}
                onChange={(e) => setDuration(e.target.value)}
                placeholder="45"
                className="min-h-[44px] w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
                required
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium">Plus de comissão (%)</label>
              <input
                type="number"
                min={0}
                max={100}
                step={0.01}
                value={commissionPlus}
                onChange={(e) => setCommissionPlus(e.target.value)}
                placeholder="0"
                className="min-h-[44px] w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
              />
              <p className="mt-1 text-xs text-muted-foreground">Percentual extra somado à comissão base do colaborador.</p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-sm font-medium">Categoria</label>
              <select
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="min-h-[44px] w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
              >
                <option value="">Sem categoria</option>
                {(categoriesData?.categories ?? []).map((cat) => (
                  <option key={cat.id} value={cat.id}>{cat.name}</option>
                ))}
              </select>
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={active}
                onChange={(e) => setActive(e.target.checked)}
                className="size-4 rounded border-border"
              />
              Serviço ativo
            </label>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] rounded-lg border border-border px-4 py-2 text-sm font-medium transition-colors hover:bg-muted"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={createService.isPending || !name.trim() || !price || !duration}
              className="min-h-[44px] rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-50"
            >
              {createService.isPending ? "Criando..." : "Criar Serviço"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
