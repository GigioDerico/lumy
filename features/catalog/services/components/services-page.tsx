// features/catalog/services/components/services-page.tsx
"use client";

import { useState } from "react";
import { Plus, Clock, MoreVertical, Search, Filter } from "lucide-react";

import { useServices } from "../hooks/use-services";
import { useCategories } from "../../categories/hooks/use-categories";
import { ViewToggle } from "../../shared/components/view-toggle";
import type { ServiceItem } from "../types";

function formatCurrency(value: number): string {
  return value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function ServiceCard({ service }: { service: ServiceItem }) {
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
        <button type="button" className="inline-flex size-8 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted">
          <MoreVertical className="size-4" />
        </button>
      </div>

      <div className="flex items-center gap-4 text-sm text-muted-foreground">
        <span className="flex items-center gap-1">
          <Clock className="size-3.5" />
          {service.duration_minutes} min
        </span>
        <span className="font-semibold text-foreground">{formatCurrency(service.price)}</span>
      </div>

      <span className={`inline-block w-fit rounded-md px-2 py-0.5 text-xs font-medium ${badgeClass}`}>
        {service.active ? "Ativo" : "Inativo"}
      </span>
    </div>
  );
}

function ServiceListItem({ service }: { service: ServiceItem }) {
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
      <span className="shrink-0 text-sm font-semibold">{formatCurrency(service.price)}</span>
      <button type="button" className="inline-flex size-8 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted">
        <MoreVertical className="size-4" />
      </button>
    </div>
  );
}

export function ServicesPage() {
  const [view, setView] = useState<"grid" | "list">("grid");
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");

  const { data, isLoading } = useServices({
    search: search.trim() || undefined,
    category_id: categoryFilter ? Number(categoryFilter) : undefined,
    limit: 50,
  });

  const { data: categoriesData } = useCategories();
  const services = data?.services ?? [];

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
            <ServiceCard key={s.id} service={s} />
          ))}
        </div>
      )}

      {!isLoading && services.length > 0 && view === "list" && (
        <div className="space-y-3">
          {services.map((s) => (
            <ServiceListItem key={s.id} service={s} />
          ))}
        </div>
      )}
    </div>
  );
}
