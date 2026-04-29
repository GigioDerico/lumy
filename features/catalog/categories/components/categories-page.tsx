// features/catalog/categories/components/categories-page.tsx
"use client";

import { useState } from "react";
import { Plus, Package } from "lucide-react";

import { useCategories } from "../hooks/use-categories";
import { useCreateCategory } from "../hooks/use-create-category";
import { useUpdateCategory } from "../hooks/use-update-category";
import { useDeleteCategory } from "../hooks/use-delete-category";
import { ViewToggle } from "../../shared/components/view-toggle";
import { ActionMenu } from "../../shared/components/action-menu";
import type { Category } from "../types";

const ICON_MAP: Record<string, React.ReactNode> = {
  box: <Package className="size-5" />,
};

const COLOR_MAP: Record<string, string> = {
  purple: "bg-violet-100 text-violet-600",
  pink: "bg-pink-100 text-pink-600",
  amber: "bg-amber-100 text-amber-600",
  emerald: "bg-emerald-100 text-emerald-600",
  blue: "bg-blue-100 text-blue-600",
  red: "bg-red-100 text-red-600",
  cyan: "bg-cyan-100 text-cyan-600",
};

function CategoryCard({ category, onToggle, onDelete }: { category: Category; onToggle: () => void; onDelete: () => void }) {
  const catColor = COLOR_MAP[category.color] ?? "bg-gray-100 text-gray-600";
  const dotColor = category.active ? "bg-emerald-500" : "bg-red-500";
  const badgeText = category.active ? "Ativa" : "Inativa";
  const badgeClass = category.active
    ? "bg-emerald-50 text-emerald-700"
    : "bg-gray-100 text-gray-600";

  return (
    <div className="relative flex flex-col gap-3 rounded-xl border border-border bg-card p-5 shadow-sm transition-shadow hover:shadow-md">
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-3">
          <span className={`flex size-10 items-center justify-center rounded-lg ${catColor}`}>
            {ICON_MAP[category.icon] ?? ICON_MAP.box}
          </span>
          <div>
            <h3 className="text-sm font-semibold text-foreground">{category.name}</h3>
            <p className="text-xs text-muted-foreground">{category.service_count} serviço{category.service_count !== 1 ? 's' : ''}</p>
          </div>
        </div>
        <ActionMenu isActive={category.active} onToggleStatus={onToggle} onDelete={onDelete} />
      </div>

      <p className="text-sm text-muted-foreground line-clamp-2">{category.description ?? "Sem descrição"}</p>

      <div className="flex items-center justify-between">
        <span className={`inline-block rounded-md px-2 py-0.5 text-xs font-medium ${badgeClass}`}>
          {badgeText}
        </span>
        <span className={`size-3 rounded-full ${dotColor}`} />
      </div>
    </div>
  );
}

function CategoryListItem({ category, onToggle, onDelete }: { category: Category; onToggle: () => void; onDelete: () => void }) {
  const catColor = COLOR_MAP[category.color] ?? "bg-gray-100 text-gray-600";
  const badgeText = category.active ? "Ativa" : "Inativa";
  const badgeClass = category.active
    ? "bg-emerald-50 text-emerald-700"
    : "bg-gray-100 text-gray-600";

  return (
    <div className="flex items-center gap-4 rounded-xl border border-border bg-card p-4 shadow-sm">
      <span className={`flex size-10 shrink-0 items-center justify-center rounded-lg ${catColor}`}>
        {ICON_MAP[category.icon] ?? ICON_MAP.box}
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <h3 className="text-sm font-semibold text-foreground">{category.name}</h3>
          <span className={`inline-block rounded-md px-2 py-0.5 text-xs font-medium ${badgeClass}`}>
            {badgeText}
          </span>
        </div>
        <p className="text-xs text-muted-foreground">{category.service_count} serviço{category.service_count !== 1 ? 's' : ''} · {category.description ?? "Sem descrição"}</p>
      </div>
      <ActionMenu isActive={category.active} onToggleStatus={onToggle} onDelete={onDelete} />
    </div>
  );
}

export function CategoriesPage() {
  const [view, setView] = useState<"grid" | "list">("grid");
  const [isCreating, setIsCreating] = useState(false);
  const [newName, setNewName] = useState("");
  const { data, isLoading } = useCategories();
  const createCategory = useCreateCategory();
  const updateCategory = useUpdateCategory();
  const deleteCategory = useDeleteCategory();

  function handleToggle(category: Category) {
    updateCategory.mutate({ id: category.id, payload: { active: !category.active } });
  }

  function handleDelete(category: Category) {
    if (!confirm(`Tem certeza que deseja excluir a categoria "${category.name}"?`)) return;
    deleteCategory.mutate(category.id);
  }

  const categories = data?.categories ?? [];

  function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!newName.trim()) return;
    createCategory.mutate(
      { name: newName.trim() },
      {
        onSuccess: () => {
          setNewName("");
          setIsCreating(false);
        },
      }
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Categorias</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Organize seus serviços em categorias para melhor gerenciamento.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <ViewToggle view={view} onChange={setView} />
          <button
            type="button"
            onClick={() => setIsCreating(true)}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            <Plus className="size-4" />
            Nova Categoria
          </button>
        </div>
      </div>

      {/* Create dialog placeholder */}
      {isCreating && (
        <div className="rounded-xl border border-border bg-card p-5 shadow-sm">
          <h3 className="mb-3 text-base font-semibold">Nova Categoria</h3>
          <form onSubmit={handleCreate} className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="flex-1">
              <label className="mb-1 block text-sm font-medium">Nome</label>
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Ex: Cabelo"
                className="min-h-[44px] w-full rounded-lg border border-border bg-card px-3 py-2 text-sm"
                autoFocus
              />
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setIsCreating(false)}
                className="min-h-[44px] rounded-lg border border-border px-4 py-2 text-sm font-medium transition-colors hover:bg-muted"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={createCategory.isPending || !newName.trim()}
                className="min-h-[44px] rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-50"
              >
                {createCategory.isPending ? "Salvando..." : "Criar"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Content */}
      {isLoading && (
        <div className={view === "grid" ? "grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3" : "space-y-3"}>
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-32 animate-pulse rounded-xl bg-muted" />
          ))}
        </div>
      )}

      {!isLoading && categories.length === 0 && (
        <div className="rounded-xl border border-border bg-card p-8 text-center shadow-sm">
          <p className="text-sm text-muted-foreground">Nenhuma categoria cadastrada.</p>
        </div>
      )}

      {!isLoading && categories.length > 0 && view === "grid" && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {categories.map((cat) => (
            <CategoryCard key={cat.id} category={cat} onToggle={() => handleToggle(cat)} onDelete={() => handleDelete(cat)} />
          ))}
        </div>
      )}

      {!isLoading && categories.length > 0 && view === "list" && (
        <div className="space-y-3">
          {categories.map((cat) => (
            <CategoryListItem key={cat.id} category={cat} onToggle={() => handleToggle(cat)} onDelete={() => handleDelete(cat)} />
          ))}
        </div>
      )}
    </div>
  );
}
