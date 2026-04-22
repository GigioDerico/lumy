"use client";

import { ChevronLeft, ChevronRight, Scissors, Tags } from "lucide-react";
import { type FormEvent, useEffect, useMemo, useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import { useCategories } from "../hooks/use-categories";
import { useCreateCategory } from "../hooks/use-create-category";
import { useCreateService } from "../hooks/use-create-service";
import { useServices } from "../hooks/use-services";
import { useUpdateService } from "../hooks/use-update-service";
import type {
  CreateServicePayload,
  ServiceItem,
  ServicesFilters,
  UpdateServicePayload,
} from "../types";

const PAGE_LIMIT = 20;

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

function getCategoryErrorMessage(errorCode?: string) {
  switch (errorCode) {
    case "validation_error":
      return "Nome inválido. Use entre 1 e 100 caracteres.";
    case "forbidden":
      return "Apenas administradores podem criar categorias.";
    case "unauthorized":
      return "Faça login novamente para criar categorias.";
    case "duplicate_name":
      return "Já existe uma categoria com esse nome.";
    default:
      return "Não foi possível criar a categoria.";
  }
}

function getServiceErrorMessage(errorCode?: string) {
  switch (errorCode) {
    case "validation_error":
      return "Campos inválidos. Revise os dados e tente novamente.";
    case "forbidden":
      return "Apenas administradores podem criar serviços.";
    case "unauthorized":
      return "Faça login novamente para criar serviços.";
    case "duplicate_name":
      return "Já existe um serviço ativo com esse nome.";
    default:
      return "Não foi possível criar o serviço.";
  }
}

function getUpdateServiceErrorMessage(errorCode?: string) {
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

type ServiceRowProps = {
  service: ServiceItem;
  isEditing: boolean;
  editPrice: string;
  editCommission: string;
  editActive: boolean;
  editFeedback: string | null;
  isSaving: boolean;
  onStartEdit: (service: ServiceItem) => void;
  onCancelEdit: () => void;
  onSaveEdit: (serviceId: number) => void;
  onEditPriceChange: (value: string) => void;
  onEditCommissionChange: (value: string) => void;
  onEditActiveChange: (value: boolean) => void;
};

function ServiceRow({
  service,
  isEditing,
  editPrice,
  editCommission,
  editActive,
  editFeedback,
  isSaving,
  onStartEdit,
  onCancelEdit,
  onSaveEdit,
  onEditPriceChange,
  onEditCommissionChange,
  onEditActiveChange,
}: ServiceRowProps) {
  return (
    <li
      className={`border-b border-border/60 px-5 py-4 last:border-b-0 ${
        service.active ? "" : "bg-destructive/5"
      }`}
    >
      <div className="flex flex-wrap items-center gap-3">
        <div className="min-w-[180px] flex-1">
          <p className="text-sm font-semibold">{service.name}</p>
          <p className="text-xs text-muted-foreground">
            {service.description || "Sem descrição"}
          </p>
        </div>

        <p className="text-sm font-semibold tabular-nums">{formatCurrency(service.price)}</p>
        <p className="text-xs text-muted-foreground">{service.duration_minutes} min</p>
        <p className="text-xs text-muted-foreground">{service.commission_rate}% comissão</p>

        <span className="rounded-full bg-secondary px-2 py-0.5 text-xs font-medium text-secondary-foreground">
          {service.category?.name ?? "Sem categoria"}
        </span>

        <span
          className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
            service.active
              ? "bg-primary/10 text-primary"
              : "bg-destructive/10 text-destructive"
          }`}
        >
          {service.active ? "Ativo" : "Inativo"}
        </span>

        <p className="text-xs text-muted-foreground">{formatDate(service.created_at)}</p>

        <Button
          type="button"
          size="sm"
          variant="ghost"
          className="ml-auto"
          onClick={() => onStartEdit(service)}
          disabled={isSaving}
        >
          Editar
        </Button>
      </div>

      {isEditing && (
        <div className="mt-4 rounded-xl border border-border/60 bg-muted/30 p-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor={`edit-price-${service.id}`}>Preço *</Label>
              <Input
                id={`edit-price-${service.id}`}
                type="number"
                min={0.01}
                step={0.01}
                inputMode="decimal"
                value={editPrice}
                onChange={(event) => onEditPriceChange(event.target.value)}
                placeholder="150.00"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor={`edit-commission-${service.id}`}>Comissão (%) *</Label>
              <Input
                id={`edit-commission-${service.id}`}
                type="number"
                min={0}
                max={100}
                step={0.01}
                inputMode="decimal"
                value={editCommission}
                onChange={(event) => onEditCommissionChange(event.target.value)}
                placeholder="30.00"
              />
            </div>

            <label
              htmlFor={`edit-active-${service.id}`}
              className="flex h-11 items-center gap-2 rounded-xl border border-border/60 px-3 text-sm sm:mt-7"
            >
              <input
                id={`edit-active-${service.id}`}
                type="checkbox"
                checked={editActive}
                onChange={(event) => onEditActiveChange(event.target.checked)}
                className="mt-0.5 size-4 rounded border-border"
              />
              Serviço ativo
            </label>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-2">
            <Button
              type="button"
              size="sm"
              onClick={() => onSaveEdit(service.id)}
              disabled={isSaving}
            >
              {isSaving ? "Salvando..." : "Salvar"}
            </Button>
            <Button type="button" size="sm" variant="ghost" onClick={onCancelEdit}>
              Cancelar
            </Button>
            {editFeedback && <p className="text-xs text-muted-foreground">{editFeedback}</p>}
          </div>
        </div>
      )}
    </li>
  );
}

export function ServicesManagement() {
  const [categoryName, setCategoryName] = useState("");
  const [categoryFeedback, setCategoryFeedback] = useState<string | null>(null);

  const [serviceName, setServiceName] = useState("");
  const [serviceDescription, setServiceDescription] = useState("");
  const [servicePrice, setServicePrice] = useState("");
  const [serviceDuration, setServiceDuration] = useState("");
  const [serviceCommission, setServiceCommission] = useState("");
  const [serviceCategoryId, setServiceCategoryId] = useState("");
  const [serviceActive, setServiceActive] = useState(true);
  const [serviceFeedback, setServiceFeedback] = useState<string | null>(null);
  const [editingServiceId, setEditingServiceId] = useState<number | null>(null);
  const [editPrice, setEditPrice] = useState("");
  const [editCommission, setEditCommission] = useState("");
  const [editActive, setEditActive] = useState(true);
  const [editFeedback, setEditFeedback] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [filterCategoryId, setFilterCategoryId] = useState("");
  const [page, setPage] = useState(1);

  const categoriesQuery = useCategories();
  const createCategory = useCreateCategory();
  const createService = useCreateService();
  const updateService = useUpdateService();

  const serviceFilters = useMemo<ServicesFilters>(
    () => ({
      page,
      limit: PAGE_LIMIT,
      search: search.trim() || undefined,
      category_id: filterCategoryId ? Number(filterCategoryId) : undefined,
    }),
    [filterCategoryId, page, search]
  );

  const servicesQuery = useServices(serviceFilters);
  const pages = Math.max(servicesQuery.data?.pages ?? 1, 1);

  useEffect(() => {
    if (page > pages) {
      setPage(pages);
    }
  }, [page, pages]);

  function handleCategorySubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setCategoryFeedback(null);

    const trimmedName = categoryName.trim();
    if (!trimmedName) {
      setCategoryFeedback("Informe o nome da categoria.");
      return;
    }

    createCategory.mutate(
      { name: trimmedName },
      {
        onSuccess: (createdCategory) => {
          setCategoryName("");
          setServiceCategoryId(String(createdCategory.id));
          setCategoryFeedback("Categoria criada com sucesso.");
        },
        onError: (error) => {
          setCategoryFeedback(
            getCategoryErrorMessage(error instanceof Error ? error.message : undefined)
          );
        },
      }
    );
  }

  function handleServiceSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setServiceFeedback(null);

    const name = serviceName.trim();
    const description = serviceDescription.trim();
    const priceValue = Number(servicePrice.replace(",", "."));
    const durationValue = Number(serviceDuration);
    const commissionValue = Number(serviceCommission.replace(",", "."));

    if (!name || name.length > 255) {
      setServiceFeedback("Nome inválido. Use entre 1 e 255 caracteres.");
      return;
    }

    if (!Number.isFinite(priceValue) || priceValue <= 0) {
      setServiceFeedback("Preço inválido. Use um valor maior que zero.");
      return;
    }

    if (!Number.isInteger(durationValue) || durationValue <= 0) {
      setServiceFeedback("Duração inválida. Use um número inteiro maior que zero.");
      return;
    }

    if (!Number.isFinite(commissionValue) || commissionValue < 0 || commissionValue > 100) {
      setServiceFeedback("Comissão inválida. Use um valor entre 0 e 100.");
      return;
    }

    const payload: CreateServicePayload = {
      name,
      description: description || null,
      price: priceValue,
      duration_minutes: durationValue,
      commission_rate: commissionValue,
      active: serviceActive,
      category_id: serviceCategoryId ? Number(serviceCategoryId) : undefined,
    };

    createService.mutate(payload, {
      onSuccess: () => {
        setServiceName("");
        setServiceDescription("");
        setServicePrice("");
        setServiceDuration("");
        setServiceCommission("");
        setServiceCategoryId("");
        setServiceActive(true);
        setServiceFeedback("Serviço criado com sucesso.");
        setPage(1);
      },
      onError: (error) => {
        setServiceFeedback(
          getServiceErrorMessage(error instanceof Error ? error.message : undefined)
        );
      },
    });
  }

  function handleStartEdit(service: ServiceItem) {
    setEditingServiceId(service.id);
    setEditPrice(String(service.price));
    setEditCommission(String(service.commission_rate));
    setEditActive(service.active);
    setEditFeedback(null);
  }

  function handleCancelEdit() {
    setEditingServiceId(null);
    setEditPrice("");
    setEditCommission("");
    setEditActive(true);
    setEditFeedback(null);
  }

  function handleSaveEdit(serviceId: number) {
    setEditFeedback(null);

    const priceValue = Number(editPrice.replace(",", "."));
    const commissionValue = Number(editCommission.replace(",", "."));

    if (!Number.isFinite(priceValue) || priceValue <= 0) {
      setEditFeedback("Preço inválido. Use um valor maior que zero.");
      return;
    }

    if (!Number.isFinite(commissionValue) || commissionValue < 0 || commissionValue > 100) {
      setEditFeedback("Comissão inválida. Use um valor entre 0 e 100.");
      return;
    }

    const payload: UpdateServicePayload = {
      price: priceValue,
      commission_rate: commissionValue,
      active: editActive,
    };

    updateService.mutate(
      { id: serviceId, payload },
      {
        onSuccess: () => {
          setEditFeedback("Serviço atualizado com sucesso.");
          setEditingServiceId(null);
        },
        onError: (error) => {
          setEditFeedback(
            getUpdateServiceErrorMessage(error instanceof Error ? error.message : undefined)
          );
        },
      }
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <section className="grid gap-6 lg:grid-cols-2">
        <article className="rounded-2xl border border-border/60 bg-card p-6 shadow-sm">
          <header className="mb-4">
            <h2 className="inline-flex items-center gap-2 text-lg font-semibold">
              <Tags className="size-4" />
              Criar categoria
            </h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Cadastre categorias para organizar os serviços.
            </p>
          </header>

          <form onSubmit={handleCategorySubmit} className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="category-name">Nome da categoria *</Label>
              <Input
                id="category-name"
                placeholder="Ex.: Cabelo"
                value={categoryName}
                onChange={(event) => setCategoryName(event.target.value)}
                maxLength={100}
              />
            </div>

            <Button type="submit" size="sm" disabled={createCategory.isPending}>
              {createCategory.isPending ? "Salvando..." : "Criar categoria"}
            </Button>

            {categoryFeedback && (
              <p className="text-xs text-muted-foreground">{categoryFeedback}</p>
            )}
          </form>

          <div className="mt-5 space-y-2 border-t border-border/60 pt-4">
            <p className="text-xs font-semibold uppercase tracking-[0.08em] text-muted-foreground">
              Categorias existentes
            </p>
            {categoriesQuery.isLoading ? (
              <p className="text-xs text-muted-foreground">Carregando categorias...</p>
            ) : categoriesQuery.isError ? (
              <p className="text-xs text-destructive">Erro ao carregar categorias.</p>
            ) : categoriesQuery.data?.categories.length ? (
              <ul className="flex flex-wrap gap-2">
                {categoriesQuery.data.categories.map((category) => (
                  <li
                    key={category.id}
                    className="rounded-full bg-secondary px-3 py-1 text-xs text-secondary-foreground"
                  >
                    {category.name}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-muted-foreground">Nenhuma categoria cadastrada.</p>
            )}
          </div>
        </article>

        <article className="rounded-2xl border border-border/60 bg-card p-6 shadow-sm">
          <header className="mb-4">
            <h2 className="inline-flex items-center gap-2 text-lg font-semibold">
              <Scissors className="size-4" />
              Criar serviço
            </h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Preencha os dados para cadastrar um novo serviço.
            </p>
          </header>

          <form onSubmit={handleServiceSubmit} className="grid gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="service-name">Nome *</Label>
              <Input
                id="service-name"
                value={serviceName}
                onChange={(event) => setServiceName(event.target.value)}
                maxLength={255}
                placeholder="Ex.: Manicure Gel"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="service-description">Descrição</Label>
              <textarea
                id="service-description"
                value={serviceDescription}
                onChange={(event) => setServiceDescription(event.target.value)}
                placeholder="Descrição opcional"
                className="min-h-20 w-full rounded-xl border border-border/80 bg-card px-4 py-2 text-sm text-foreground shadow-sm outline-none placeholder:text-muted-foreground/60 focus-visible:border-primary/30 focus-visible:ring-2 focus-visible:ring-primary/20"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="service-price">Preço *</Label>
                <Input
                  id="service-price"
                  type="number"
                  min={0.01}
                  step={0.01}
                  inputMode="decimal"
                  placeholder="150.00"
                  value={servicePrice}
                  onChange={(event) => setServicePrice(event.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="service-duration">Duração (min) *</Label>
                <Input
                  id="service-duration"
                  type="number"
                  min={1}
                  step={1}
                  inputMode="numeric"
                  placeholder="45"
                  value={serviceDuration}
                  onChange={(event) => setServiceDuration(event.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="service-commission">Comissão (%) *</Label>
                <Input
                  id="service-commission"
                  type="number"
                  min={0}
                  max={100}
                  step={0.01}
                  inputMode="decimal"
                  placeholder="30.00"
                  value={serviceCommission}
                  onChange={(event) => setServiceCommission(event.target.value)}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="service-category">Categoria</Label>
                <select
                  id="service-category"
                  value={serviceCategoryId}
                  onChange={(event) => setServiceCategoryId(event.target.value)}
                  className="h-11 w-full rounded-xl border border-border/80 bg-card px-4 text-sm text-foreground shadow-sm outline-none focus-visible:border-primary/30 focus-visible:ring-2 focus-visible:ring-primary/20"
                >
                  <option value="">Sem categoria</option>
                  {(categoriesQuery.data?.categories ?? []).map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.name}
                    </option>
                  ))}
                </select>
              </div>

              <label
                htmlFor="service-active"
                className="flex h-11 items-center gap-2 rounded-xl border border-border/60 px-3 text-sm sm:mt-7"
              >
                <input
                  id="service-active"
                  type="checkbox"
                  checked={serviceActive}
                  onChange={(event) => setServiceActive(event.target.checked)}
                  className="mt-0.5 size-4 rounded border-border"
                />
                Serviço ativo
              </label>
            </div>

            <Button type="submit" size="sm" disabled={createService.isPending}>
              {createService.isPending ? "Salvando..." : "Criar serviço"}
            </Button>

            {serviceFeedback && (
              <p className="text-xs text-muted-foreground">{serviceFeedback}</p>
            )}
          </form>
        </article>
      </section>

      <section className="rounded-2xl border border-border/60 bg-card shadow-sm">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border/60 px-5 py-4">
          <div>
            <h2 className="text-lg font-semibold">Serviços cadastrados</h2>
            <p className="text-xs text-muted-foreground">
              {servicesQuery.data?.total ?? 0} serviço(s)
            </p>
          </div>

          <div className="flex w-full flex-wrap items-center gap-3 sm:w-auto">
            <Input
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
              placeholder="Buscar por nome ou descrição"
              className="h-10 w-full sm:w-64"
            />

            <select
              value={filterCategoryId}
              onChange={(event) => {
                setFilterCategoryId(event.target.value);
                setPage(1);
              }}
              className="h-10 w-full rounded-xl border border-border/80 bg-card px-3 text-sm text-foreground shadow-sm outline-none focus-visible:border-primary/30 focus-visible:ring-2 focus-visible:ring-primary/20 sm:w-52"
            >
              <option value="">Todas as categorias</option>
              {(categoriesQuery.data?.categories ?? []).map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>
          </div>
        </header>

        {servicesQuery.isLoading ? (
          <div className="px-5 py-8 text-sm text-muted-foreground">Carregando serviços...</div>
        ) : servicesQuery.isError ? (
          <div className="px-5 py-8 text-sm text-destructive">
            Não foi possível carregar os serviços.
          </div>
        ) : !servicesQuery.data || servicesQuery.data.services.length === 0 ? (
          <div className="px-5 py-8 text-sm text-muted-foreground">Nenhum serviço encontrado.</div>
        ) : (
          <>
            <ul>
              {servicesQuery.data.services.map((service) => (
                <ServiceRow
                  key={service.id}
                  service={service}
                  isEditing={editingServiceId === service.id}
                  editPrice={editPrice}
                  editCommission={editCommission}
                  editActive={editActive}
                  editFeedback={editFeedback}
                  isSaving={updateService.isPending && editingServiceId === service.id}
                  onStartEdit={handleStartEdit}
                  onCancelEdit={handleCancelEdit}
                  onSaveEdit={handleSaveEdit}
                  onEditPriceChange={setEditPrice}
                  onEditCommissionChange={setEditCommission}
                  onEditActiveChange={setEditActive}
                />
              ))}
            </ul>

            {servicesQuery.data.pages > 1 && (
              <footer className="flex items-center justify-between border-t border-border/60 px-5 py-4">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setPage((value) => value - 1)}
                  disabled={page <= 1}
                >
                  <ChevronLeft className="size-4" />
                  Anterior
                </Button>

                <p className="text-xs text-muted-foreground">
                  Página {page} de {servicesQuery.data.pages}
                </p>

                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setPage((value) => value + 1)}
                  disabled={page >= servicesQuery.data.pages}
                >
                  Próxima
                  <ChevronRight className="size-4" />
                </Button>
              </footer>
            )}
          </>
        )}
      </section>
    </div>
  );
}
