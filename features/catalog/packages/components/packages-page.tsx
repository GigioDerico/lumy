// features/catalog/packages/components/packages-page.tsx
"use client";

import { useState, useMemo } from "react";
import { Plus, Clock, Percent, Package, Search, Filter, X } from "lucide-react";

import { usePackages } from "../hooks/use-packages";
import { useCreatePackage } from "../hooks/use-create-package";
import { useUpdatePackage } from "../hooks/use-update-package";
import { useDeletePackage } from "../hooks/use-delete-package";
import { useServices } from "../../services/hooks/use-services";
import { ViewToggle } from "../../shared/components/view-toggle";
import { ActionMenu } from "../../shared/components/action-menu";
import type { PackageItem } from "../types";

function formatCurrency(value: number): string {
  return value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

type PackageTotalsService = {
  id: number;
  price: number;
  duration_minutes: number;
};

type PackageTotalsFallback = {
  duration_minutes: number;
  original_price: number;
  price: number;
};

export function calculatePackageEditTotals({
  availableServices,
  selectedServiceIds,
  discount,
  fallback,
}: {
  availableServices: PackageTotalsService[];
  selectedServiceIds: number[];
  discount: number;
  fallback: PackageTotalsFallback;
}) {
  const selected = availableServices.filter((service) => selectedServiceIds.includes(service.id));
  const hasMissingSelectedServices = selected.length !== selectedServiceIds.length;

  if (hasMissingSelectedServices) {
    return {
      totalDuration: fallback.duration_minutes,
      originalPrice: fallback.original_price,
      finalPrice: fallback.price,
      hasMissingSelectedServices,
    };
  }

  const totalDuration = selected.reduce((sum, service) => sum + service.duration_minutes, 0);
  const originalPrice = selected.reduce((sum, service) => sum + Math.round(service.price * 100), 0);
  const finalPrice = Math.round(originalPrice * (1 - discount / 100));

  return {
    totalDuration,
    originalPrice,
    finalPrice,
    hasMissingSelectedServices,
  };
}

function PackageCard({ pkg, onToggle, onDelete, onEdit }: { pkg: PackageItem; onToggle: () => void; onDelete: () => void; onEdit: () => void }) {
  const badgeClass = pkg.active
    ? "bg-emerald-50 text-emerald-700"
    : "bg-gray-100 text-gray-600";

  return (
    <div className="relative flex flex-col gap-4 rounded-xl border border-border bg-card p-5 shadow-sm transition-shadow hover:shadow-md">
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-3">
          <span className="flex size-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <Package className="size-5" />
          </span>
          <div>
            <h3 className="text-sm font-semibold text-foreground">{pkg.name}</h3>
            <p className="text-xs text-muted-foreground">{pkg.description ?? "Sem descrição"}</p>
          </div>
        </div>
        <ActionMenu isActive={pkg.active} onEdit={onEdit} onToggleStatus={onToggle} onDelete={onDelete} />
      </div>

      <div>
        <p className="mb-1.5 text-xs font-medium text-muted-foreground">Serviços inclusos:</p>
        <div className="flex flex-wrap gap-1.5">
          {pkg.services.map((s) => (
            <span key={s.id} className="inline-block rounded-md border border-border bg-muted/50 px-2 py-0.5 text-xs text-foreground">
              {s.name}
            </span>
          ))}
        </div>
      </div>

      <div className="flex items-center gap-4 text-sm text-muted-foreground">
        <span className="flex items-center gap-1">
          <Clock className="size-3.5" />
          {pkg.duration_minutes} min
        </span>
        <span className="flex items-center gap-1 text-emerald-600">
          <Percent className="size-3.5" />
          {pkg.discount_percent}% OFF
        </span>
      </div>

      <div className="flex items-end justify-between">
        <div>
          <p className="text-xs text-muted-foreground line-through">De {formatCurrency(pkg.original_price / 100)}</p>
          <p className="text-lg font-bold text-foreground">Por {formatCurrency(pkg.price / 100)}</p>
        </div>
        <span className={`inline-block rounded-md px-2 py-0.5 text-xs font-medium ${badgeClass}`}>
          {pkg.active ? "Ativo" : "Inativo"}
        </span>
      </div>
    </div>
  );
}

function PackageListItem({ pkg, onToggle, onDelete, onEdit }: { pkg: PackageItem; onToggle: () => void; onDelete: () => void; onEdit: () => void }) {
  const badgeClass = pkg.active
    ? "bg-emerald-50 text-emerald-700"
    : "bg-gray-100 text-gray-600";

  return (
    <div className="flex items-center gap-4 rounded-xl border border-border bg-card p-4 shadow-sm">
      <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
        <Package className="size-5" />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <h3 className="text-sm font-semibold text-foreground">{pkg.name}</h3>
          <span className={`inline-block rounded-md px-2 py-0.5 text-xs font-medium ${badgeClass}`}>
            {pkg.active ? "Ativo" : "Inativo"}
          </span>
        </div>
        <p className="text-xs text-muted-foreground">
          {pkg.services.length} serviço{pkg.services.length !== 1 ? 's' : ''} · {pkg.duration_minutes} min · {pkg.discount_percent}% OFF
        </p>
      </div>
      <div className="shrink-0 text-right">
        <p className="text-xs text-muted-foreground line-through">{formatCurrency(pkg.original_price / 100)}</p>
        <p className="text-sm font-semibold">{formatCurrency(pkg.price / 100)}</p>
      </div>
      <ActionMenu isActive={pkg.active} onEdit={onEdit} onToggleStatus={onToggle} onDelete={onDelete} />
    </div>
  );
}

export function PackagesPage() {
  const [view, setView] = useState<"grid" | "list">("grid");
  const [search, setSearch] = useState("");
  const [showModal, setShowModal] = useState(false);
  const [editingPackage, setEditingPackage] = useState<PackageItem | null>(null);

  const { data, isLoading } = usePackages({
    search: search.trim() || undefined,
    limit: 50,
  });

  const packages = data?.packages ?? [];
  const updatePackage = useUpdatePackage();
  const deletePackage = useDeletePackage();

  function handleToggle(pkg: PackageItem) {
    updatePackage.mutate({ id: pkg.id, payload: { active: !pkg.active } });
  }

  function handleDelete(pkg: PackageItem) {
    if (!confirm(`Tem certeza que deseja excluir o pacote "${pkg.name}"?`)) return;
    deletePackage.mutate(pkg.id);
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Pacotes</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Crie combos de serviços com preços especiais.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowModal(true)}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
        >
          <Plus className="size-4" />
          Novo Pacote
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
            placeholder="Buscar pacotes..."
            className="min-h-[44px] w-full rounded-lg border border-border bg-background pl-10 pr-3 py-2 text-sm"
          />
        </div>
        <div className="flex items-center gap-2">
          <button type="button" className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-border bg-background px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted">
            <Filter className="size-4" />
            Filtros
          </button>
          <ViewToggle view={view} onChange={setView} />
        </div>
      </div>

      {/* Content */}
      {isLoading && (
        <div className={view === "grid" ? "grid grid-cols-1 gap-4 sm:grid-cols-2" : "space-y-3"}>
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-48 animate-pulse rounded-xl bg-muted" />
          ))}
        </div>
      )}

      {!isLoading && packages.length === 0 && (
        <div className="rounded-xl border border-border bg-card p-8 text-center shadow-sm">
          <p className="text-sm text-muted-foreground">Nenhum pacote encontrado.</p>
        </div>
      )}

      {!isLoading && packages.length > 0 && view === "grid" && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {packages.map((pkg) => (
            <PackageCard key={pkg.id} pkg={pkg} onToggle={() => handleToggle(pkg)} onDelete={() => handleDelete(pkg)} onEdit={() => setEditingPackage(pkg)} />
          ))}
        </div>
      )}

      {!isLoading && packages.length > 0 && view === "list" && (
        <div className="space-y-3">
          {packages.map((pkg) => (
            <PackageListItem key={pkg.id} pkg={pkg} onToggle={() => handleToggle(pkg)} onDelete={() => handleDelete(pkg)} onEdit={() => setEditingPackage(pkg)} />
          ))}
        </div>
      )}

      {showModal && <NewPackageModal onClose={() => setShowModal(false)} />}
      {editingPackage && <EditPackageModal pkg={editingPackage} onClose={() => setEditingPackage(null)} />}
    </div>
  );
}

function EditPackageModal({ pkg, onClose }: { pkg: PackageItem; onClose: () => void }) {
  const [name, setName] = useState(pkg.name);
  const [description, setDescription] = useState(pkg.description ?? "");
  const [discount, setDiscount] = useState(pkg.discount_percent);
  const [selectedServiceIds, setSelectedServiceIds] = useState<number[]>(pkg.services.map((s) => s.id));

  const { data: servicesData } = useServices({ limit: 100 });
  const updatePackage = useUpdatePackage();

  const availableServices = useMemo(() => servicesData?.services ?? [], [servicesData?.services]);

  const { totalDuration, originalPrice, finalPrice, hasMissingSelectedServices } = useMemo(
    () =>
      calculatePackageEditTotals({
        availableServices,
        selectedServiceIds,
        discount,
        fallback: pkg,
      }),
    [selectedServiceIds, availableServices, discount, pkg]
  );

  function toggleService(id: number) {
    setSelectedServiceIds((prev) =>
      prev.includes(id) ? prev.filter((sid) => sid !== id) : [...prev, id]
    );
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || selectedServiceIds.length === 0) return;

    updatePackage.mutate(
      {
        id: pkg.id,
        payload: {
          name: name.trim(),
          description: description.trim() || null,
          duration_minutes: totalDuration,
          discount_percent: discount,
          price: finalPrice,
          original_price: originalPrice,
          service_ids: selectedServiceIds,
        },
      },
      { onSuccess: () => onClose() }
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-lg rounded-2xl bg-card p-6 shadow-xl">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold text-foreground">Editar Pacote</h2>
            <p className="text-sm text-muted-foreground">Altere as informações do pacote.</p>
          </div>
          <button type="button" onClick={onClose} className="inline-flex size-8 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted">
            <X className="size-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1 block text-sm font-medium">Nome do Pacote</label>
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
              rows={3}
              className="min-h-[80px] w-full rounded-lg border border-border bg-background px-3 py-2 text-sm resize-none"
            />
          </div>

          <div>
            <label className="mb-2 block text-sm font-medium">Serviços Inclusos</label>
            <div className="max-h-48 overflow-y-auto rounded-lg border border-border p-3 space-y-2">
              {availableServices.length === 0 && (
                <p className="text-sm text-muted-foreground">Nenhum serviço disponível.</p>
              )}
              {availableServices.map((s) => (
                <label key={s.id} className="flex items-center gap-2 text-sm cursor-pointer">
                  <input
                    type="checkbox"
                    checked={selectedServiceIds.includes(s.id)}
                    onChange={() => toggleService(s.id)}
                    className="size-4 rounded border-border"
                  />
                  {s.name}
                </label>
              ))}
            </div>
            <p className="mt-1 text-xs text-muted-foreground">{selectedServiceIds.length} serviço{selectedServiceIds.length !== 1 ? 's' : ''} selecionado{selectedServiceIds.length !== 1 ? 's' : ''}</p>
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium">Desconto (%)</label>
            <input
              type="number"
              min={0}
              max={100}
              value={discount}
              onChange={(e) => setDiscount(Number(e.target.value))}
              className="min-h-[44px] w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
            />
          </div>

          {selectedServiceIds.length > 0 && (
            <div className="rounded-lg bg-muted/50 p-3 text-sm">
              <p className="text-muted-foreground">Tempo total: <span className="font-medium text-foreground">{totalDuration} min</span></p>
              <p className="text-muted-foreground">Preço original: <span className="font-medium text-foreground">{formatCurrency(originalPrice / 100)}</span></p>
              <p className="text-muted-foreground">Preço final: <span className="font-semibold text-primary">{formatCurrency(finalPrice / 100)}</span></p>
            </div>
          )}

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
              disabled={updatePackage.isPending || hasMissingSelectedServices || !name.trim() || selectedServiceIds.length === 0}
              className="min-h-[44px] rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-50"
            >
              {updatePackage.isPending ? "Salvando..." : "Salvar Alterações"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function NewPackageModal({ onClose }: { onClose: () => void }) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [discount, setDiscount] = useState(20);
  const [selectedServiceIds, setSelectedServiceIds] = useState<number[]>([]);

  const { data: servicesData } = useServices({ limit: 100 });
  const createPackage = useCreatePackage();

  const availableServices = useMemo(() => servicesData?.services ?? [], [servicesData?.services]);

  const { totalDuration, originalPrice, finalPrice } = useMemo(() => {
    const selected = availableServices.filter((s) => selectedServiceIds.includes(s.id));
    const duration = selected.reduce((sum, s) => sum + s.duration_minutes, 0);
    const original = selected.reduce((sum, s) => sum + Math.round(s.price * 100), 0);
    const final = Math.round(original * (1 - discount / 100));
    return { totalDuration: duration, originalPrice: original, finalPrice: final };
  }, [selectedServiceIds, availableServices, discount]);

  function toggleService(id: number) {
    setSelectedServiceIds((prev) =>
      prev.includes(id) ? prev.filter((sid) => sid !== id) : [...prev, id]
    );
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || selectedServiceIds.length === 0) return;

    createPackage.mutate(
      {
        name: name.trim(),
        description: description.trim() || undefined,
        duration_minutes: totalDuration,
        discount_percent: discount,
        price: finalPrice,
        original_price: originalPrice,
        service_ids: selectedServiceIds,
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
            <h2 className="text-lg font-semibold text-foreground">Novo Pacote</h2>
            <p className="text-sm text-muted-foreground">Crie um pacote combinando serviços com desconto especial.</p>
          </div>
          <button type="button" onClick={onClose} className="inline-flex size-8 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted">
            <X className="size-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1 block text-sm font-medium">Nome do Pacote</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ex: Dia de Noiva"
              className="min-h-[44px] w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
              required
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium">Descrição</label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Descreva o pacote..."
              rows={3}
              className="min-h-[80px] w-full rounded-lg border border-border bg-background px-3 py-2 text-sm resize-none"
            />
          </div>

          <div>
            <label className="mb-2 block text-sm font-medium">Serviços Inclusos</label>
            <div className="max-h-48 overflow-y-auto rounded-lg border border-border p-3 space-y-2">
              {availableServices.length === 0 && (
                <p className="text-sm text-muted-foreground">Nenhum serviço disponível.</p>
              )}
              {availableServices.map((s) => (
                <label key={s.id} className="flex items-center gap-2 text-sm cursor-pointer">
                  <input
                    type="checkbox"
                    checked={selectedServiceIds.includes(s.id)}
                    onChange={() => toggleService(s.id)}
                    className="size-4 rounded border-border"
                  />
                  {s.name}
                </label>
              ))}
            </div>
            <p className="mt-1 text-xs text-muted-foreground">{selectedServiceIds.length} serviço{selectedServiceIds.length !== 1 ? 's' : ''} selecionado{selectedServiceIds.length !== 1 ? 's' : ''}</p>
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium">Desconto (%)</label>
            <input
              type="number"
              min={0}
              max={100}
              value={discount}
              onChange={(e) => setDiscount(Number(e.target.value))}
              className="min-h-[44px] w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
            />
          </div>

          {selectedServiceIds.length > 0 && (
            <div className="rounded-lg bg-muted/50 p-3 text-sm">
              <p className="text-muted-foreground">Tempo total: <span className="font-medium text-foreground">{totalDuration} min</span></p>
              <p className="text-muted-foreground">Preço original: <span className="font-medium text-foreground">{formatCurrency(originalPrice / 100)}</span></p>
              <p className="text-muted-foreground">Preço final: <span className="font-semibold text-primary">{formatCurrency(finalPrice / 100)}</span></p>
            </div>
          )}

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
              disabled={createPackage.isPending || !name.trim() || selectedServiceIds.length === 0}
              className="min-h-[44px] rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-50"
            >
              {createPackage.isPending ? "Criando..." : "Criar Pacote"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
