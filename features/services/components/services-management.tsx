"use client";

import { ChevronLeft, ChevronRight, Scissors, Tags } from "lucide-react";
import { type FormEvent, useEffect, useMemo, useState } from "react";

import { DiscardChangesAlert } from "@/components/shared/discard-changes-alert";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import { useCategories } from "../hooks/use-categories";
import { useCreateCategory } from "../hooks/use-create-category";
import { useCreateService } from "../hooks/use-create-service";
import { useServices } from "../hooks/use-services";
import { ServiceDetailsContent } from "./service-details-content";
import type {
  CreateServicePayload,
  ServiceItem,
  ServicesFilters,
} from "../types";

const PAGE_LIMIT = 20;

type DashboardRole = "admin" | "professional" | "receptionist" | null;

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

function ServiceRow({ service, canEdit }: { service: ServiceItem; canEdit: boolean }) {
  const [isOpen, setIsOpen] = useState(false);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [isDiscardAlertOpen, setIsDiscardAlertOpen] = useState(false);

  function handleDialogOpenChange(nextOpen: boolean) {
    if (!nextOpen && hasUnsavedChanges) {
      setIsDiscardAlertOpen(true);
      return;
    }
    setIsOpen(nextOpen);
  }

  function handleCloseDialog() {
    handleDialogOpenChange(false);
  }

  function confirmDiscardChanges() {
    setHasUnsavedChanges(false);
    setIsDiscardAlertOpen(false);
    setIsOpen(false);
  }

  return (
    <li className={`border-b border-border/60 last:border-b-0 ${service.active ? "" : "bg-destructive/5"}`}>
      <Dialog open={isOpen} onOpenChange={handleDialogOpenChange}>
        <DialogTrigger asChild>
          <button
            type="button"
            className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-muted/50 focus:outline-none focus:ring-2 focus:ring-primary/25 md:px-5 md:py-4"
          >
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold">{service.name}</p>
              <p className="truncate text-xs text-muted-foreground">
                {service.description || "Sem descrição"}
              </p>
            </div>

            <p className="shrink-0 text-sm font-semibold tabular-nums">{formatCurrency(service.price)}</p>
            <p className="hidden shrink-0 text-xs text-muted-foreground sm:block">{service.duration_minutes} min</p>
            <p className="hidden shrink-0 text-xs text-muted-foreground md:block">{service.commission_plus}% plus</p>

            <span className="shrink-0 rounded-full bg-secondary px-2 py-0.5 text-xs font-medium text-secondary-foreground">
              {service.category?.name ?? "Sem cat."}
            </span>

            <span
              className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold ${
                service.active ? "bg-primary/10 text-primary" : "bg-destructive/10 text-destructive"
              }`}
            >
              {service.active ? "Ativo" : "Inativo"}
            </span>

            <p className="hidden shrink-0 text-xs text-muted-foreground md:block">{formatDate(service.created_at)}</p>
          </button>
        </DialogTrigger>

        <DialogContent className="max-w-full sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Detalhes do serviço</DialogTitle>
            <DialogDescription>
              Consulte os dados e, se permitido, edite no mesmo popup.
            </DialogDescription>
          </DialogHeader>

          <ServiceDetailsContent
            service={service}
            canEdit={canEdit}
            onDirtyChange={setHasUnsavedChanges}
            onClose={handleCloseDialog}
            onSaved={() => {
              setHasUnsavedChanges(false);
              setIsOpen(false);
            }}
          />
        </DialogContent>
      </Dialog>

      <DiscardChangesAlert
        open={isDiscardAlertOpen}
        onOpenChange={setIsDiscardAlertOpen}
        onConfirm={confirmDiscardChanges}
      />
    </li>
  );
}

type ServicesManagementProps = {
  viewerRole: DashboardRole;
};

export function ServicesManagement({ viewerRole }: ServicesManagementProps) {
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

  const [search, setSearch] = useState("");
  const [filterCategoryId, setFilterCategoryId] = useState("");
  const [page, setPage] = useState(1);

  const categoriesQuery = useCategories();
  const createCategory = useCreateCategory();
  const createService = useCreateService();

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

  const canEditServices = viewerRole === "admin";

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
      commission_plus: commissionValue,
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
        setServiceFeedback(getServiceErrorMessage(error instanceof Error ? error.message : undefined));
      },
    });
  }

  return (
    <div className="flex flex-col gap-6">
      <section className="grid gap-4 md:gap-6 lg:grid-cols-2">
        <article className="rounded-2xl border border-border/60 bg-card p-4 shadow-sm md:p-6">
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

            {categoryFeedback && <p className="text-xs text-muted-foreground">{categoryFeedback}</p>}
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

        <article className="rounded-2xl border border-border/60 bg-card p-4 shadow-sm md:p-6">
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
                <Label htmlFor="service-commission">Plus de comissão (%)</Label>
                <Input
                  id="service-commission"
                  type="number"
                  min={0}
                  max={100}
                  step={0.01}
                  inputMode="decimal"
                  placeholder="0"
                  value={serviceCommission}
                  onChange={(event) => setServiceCommission(event.target.value)}
                />
                <p className="text-xs text-muted-foreground">Percentual extra somado à comissão base do colaborador.</p>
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

            {serviceFeedback && <p className="text-xs text-muted-foreground">{serviceFeedback}</p>}
          </form>
        </article>
      </section>

      <section className="rounded-2xl border border-border/60 bg-card shadow-sm">
        <header className="flex flex-col gap-3 border-b border-border/60 px-4 py-4 sm:flex-row sm:items-center sm:justify-between md:px-5">
          <div>
            <h2 className="text-lg font-semibold">Serviços cadastrados</h2>
            <p className="text-xs text-muted-foreground">{servicesQuery.data?.total ?? 0} serviço(s)</p>
          </div>

          <div className="flex w-full flex-col gap-3 sm:flex-row sm:items-center sm:w-auto">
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
                <ServiceRow key={service.id} service={service} canEdit={canEditServices} />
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
