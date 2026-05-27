// features/catalog/services/components/edit-service-modal.tsx
"use client";

import { useState } from "react";
import { X } from "lucide-react";

import { useCategories } from "../../categories/hooks/use-categories";
import { useUpdateService } from "../../../services/hooks/use-update-service";
import type { ServiceItem } from "../types";

interface EditServiceModalProps {
  service: ServiceItem;
  onClose: () => void;
}

export function EditServiceModal({ service, onClose }: EditServiceModalProps) {
  const [name, setName] = useState(service.name);
  const [description, setDescription] = useState(service.description ?? "");
  const [price, setPrice] = useState(String(service.price));
  const [promotionalPrice, setPromotionalPrice] = useState(service.promotional_price != null ? String(service.promotional_price) : "");
  const [duration, setDuration] = useState(String(service.duration_minutes));
  const [commissionPlus, setCommissionPlus] = useState(String(service.commission_plus));
  const [categoryId, setCategoryId] = useState(String(service.category?.id ?? ""));
  const [active, setActive] = useState(service.active);

  const { data: categoriesData } = useCategories();
  const updateService = useUpdateService();

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || !price || !duration) return;

    const payload: Record<string, unknown> = {};

    if (name.trim() !== service.name) payload.name = name.trim();
    if (description.trim() !== (service.description ?? "")) payload.description = description.trim() || null;

    const priceValue = Number(price.replace(",", "."));
    if (priceValue !== service.price) payload.price = priceValue;

    const promoValue = promotionalPrice ? Number(promotionalPrice.replace(",", ".")) : null;
    if (promoValue !== service.promotional_price) payload.promotional_price = promoValue;

    const durationValue = Number(duration);
    if (durationValue !== service.duration_minutes) payload.duration_minutes = durationValue;

    const commissionValue = Number(commissionPlus.replace(",", "."));
    if (commissionValue !== service.commission_plus) payload.commission_plus = commissionValue;

    const finalCategoryId = categoryId ? Number(categoryId) : null;
    if (finalCategoryId !== (service.category?.id ?? null)) payload.category_id = finalCategoryId;

    if (active !== service.active) payload.active = active;

    if (Object.keys(payload).length === 0) {
      onClose();
      return;
    }

    updateService.mutate(
      { id: service.id, payload: payload as never },
      { onSuccess: () => onClose() }
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-lg rounded-2xl bg-card p-6 shadow-xl">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold text-foreground">Editar Serviço</h2>
            <p className="text-sm text-muted-foreground">Altere os dados do serviço.</p>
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
                className="min-h-[44px] w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
              />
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
            <label className="flex items-center gap-2 text-sm pt-6">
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
              disabled={updateService.isPending || !name.trim() || !price || !duration}
              className="min-h-[44px] rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-50"
            >
              {updateService.isPending ? "Salvando..." : "Salvar"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
