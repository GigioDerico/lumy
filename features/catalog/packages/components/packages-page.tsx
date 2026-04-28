// features/catalog/packages/components/packages-page.tsx
"use client";

import { useState } from "react";
import { Plus, Clock, Percent, Package, MoreVertical, Search, Filter } from "lucide-react";

import { usePackages } from "../hooks/use-packages";
import { ViewToggle } from "../../shared/components/view-toggle";
import type { PackageItem } from "../types";

function formatCurrency(value: number): string {
  return value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function PackageCard({ pkg }: { pkg: PackageItem }) {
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
        <button type="button" className="inline-flex size-8 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted">
          <MoreVertical className="size-4" />
        </button>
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
          <p className="text-xs text-muted-foreground line-through">De {formatCurrency(pkg.original_price)}</p>
          <p className="text-lg font-bold text-foreground">Por {formatCurrency(pkg.price)}</p>
        </div>
        <span className={`inline-block rounded-md px-2 py-0.5 text-xs font-medium ${badgeClass}`}>
          {pkg.active ? "Ativo" : "Inativo"}
        </span>
      </div>
    </div>
  );
}

function PackageListItem({ pkg }: { pkg: PackageItem }) {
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
        <p className="text-xs text-muted-foreground line-through">{formatCurrency(pkg.original_price)}</p>
        <p className="text-sm font-semibold">{formatCurrency(pkg.price)}</p>
      </div>
      <button type="button" className="inline-flex size-8 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted">
        <MoreVertical className="size-4" />
      </button>
    </div>
  );
}

export function PackagesPage() {
  const [view, setView] = useState<"grid" | "list">("grid");
  const [search, setSearch] = useState("");

  const { data, isLoading } = usePackages({
    search: search.trim() || undefined,
    limit: 50,
  });

  const packages = data?.packages ?? [];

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
            <PackageCard key={pkg.id} pkg={pkg} />
          ))}
        </div>
      )}

      {!isLoading && packages.length > 0 && view === "list" && (
        <div className="space-y-3">
          {packages.map((pkg) => (
            <PackageListItem key={pkg.id} pkg={pkg} />
          ))}
        </div>
      )}
    </div>
  );
}
