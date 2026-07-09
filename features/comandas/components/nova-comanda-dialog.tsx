"use client";

import { useState, useRef, useEffect } from "react";
import type { ServiceItem } from "@/features/services/types";
import { Plus, Search, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { useEmployeeOptions } from "@/features/appointments";
import { useCustomers } from "@/features/customers";
import { useDebounce } from "@/features/customers/hooks/use-debounce";
import { useServices } from "@/features/services";

import { useCreateComanda } from "../hooks/use-create-comanda";

interface SelectedCustomer {
  id: string;
  name: string;
  phone: string | null;
}

export function NovaComandaDialog() {
  const [isOpen, setIsOpen] = useState(false);

  // --- cliente (obrigatório) ---
  const [customerSearch, setCustomerSearch] = useState("");
  const [selectedCustomer, setSelectedCustomer] = useState<SelectedCustomer | null>(null);
  const [showDropdown, setShowDropdown] = useState(false);
  const debouncedSearch = useDebounce(customerSearch, 300);
  const searchRef = useRef<HTMLDivElement>(null);

  // --- serviço / profissional (opcionais) ---
  const [selectedServiceItem, setSelectedServiceItem] = useState<ServiceItem | null>(null);
  const [serviceQuery, setServiceQuery] = useState("");
  const [serviceDropdownOpen, setServiceDropdownOpen] = useState(false);
  const serviceRef = useRef<HTMLDivElement>(null);
  const [employeePublicId, setEmployeePublicId] = useState("");

  const [rootError, setRootError] = useState("");

  const createComanda = useCreateComanda();
  const customersQuery = useCustomers({
    page: 1,
    limit: 10,
    search: debouncedSearch || undefined,
  });
  const servicesQuery = useServices({ page: 1, limit: 500 });
  const employeesQuery = useEmployeeOptions();

  // Fecha dropdowns ao clicar fora
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setShowDropdown(false);
      }
      if (serviceRef.current && !serviceRef.current.contains(e.target as Node)) {
        setServiceDropdownOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  function handleReset() {
    setCustomerSearch("");
    setSelectedCustomer(null);
    setShowDropdown(false);
    setSelectedServiceItem(null);
    setServiceQuery("");
    setServiceDropdownOpen(false);
    setEmployeePublicId("");
    setRootError("");
  }

  function handleClose() {
    handleReset();
    setIsOpen(false);
  }

  function handleSelectCustomer(c: SelectedCustomer) {
    setSelectedCustomer(c);
    setCustomerSearch("");
    setShowDropdown(false);
  }

  function handleClearCustomer() {
    setSelectedCustomer(null);
    setCustomerSearch("");
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedCustomer) {
      setRootError("Selecione um cliente para continuar.");
      return;
    }
    setRootError("");

    const serviceIds = selectedServiceItem ? [selectedServiceItem.id] : [];
    const empId = employeePublicId ? Number(employeePublicId) : undefined;

    createComanda.mutate(
      {
        customerId: selectedCustomer.id,
        servicePublicIds: serviceIds,
        employeePublicId: empId,
      },
      {
        onSuccess: () => handleClose(),
        onError: (err) => setRootError(err.message),
      }
    );
  }

  const customers = customersQuery.data?.customers ?? [];
  const showResults = showDropdown && debouncedSearch.length >= 1;

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button size="sm" className="min-h-[44px] gap-1.5">
          <Plus className="size-4" />
          Nova Comanda
        </Button>
      </DialogTrigger>

      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Nova Comanda</DialogTitle>
          <DialogDescription>
            Apenas o cliente é obrigatório. Serviço e profissional são opcionais.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4 py-2">
          {/* Cliente */}
          <div className="flex flex-col gap-1.5" ref={searchRef}>
            <Label>Cliente *</Label>

            {selectedCustomer ? (
              <div className="flex items-center justify-between rounded-xl border border-primary/30 bg-primary/5 px-4 py-2.5">
                <div>
                  <p className="text-sm font-medium">{selectedCustomer.name}</p>
                  {selectedCustomer.phone && (
                    <p className="text-xs text-muted-foreground">{selectedCustomer.phone}</p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={handleClearCustomer}
                  className="ml-2 rounded p-1 text-muted-foreground hover:text-foreground"
                  aria-label="Remover cliente"
                >
                  <X className="size-4" />
                </button>
              </div>
            ) : (
              <div className="relative">
                <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                <input
                  type="text"
                  placeholder="Buscar por nome ou celular..."
                  value={customerSearch}
                  onChange={(e) => {
                    setCustomerSearch(e.target.value);
                    setShowDropdown(true);
                  }}
                  onFocus={() => setShowDropdown(true)}
                  className="h-11 w-full rounded-xl border border-border/80 bg-card pl-9 pr-4 text-sm outline-none focus-visible:border-primary/30 focus-visible:ring-2 focus-visible:ring-primary/20"
                  disabled={createComanda.isPending}
                  autoComplete="off"
                />

                {showResults && (
                  <div className="absolute z-50 mt-1 w-full rounded-xl border border-border bg-card shadow-md">
                    {customersQuery.isLoading ? (
                      <p className="px-4 py-3 text-sm text-muted-foreground">Buscando...</p>
                    ) : customers.length === 0 ? (
                      <p className="px-4 py-3 text-sm text-muted-foreground">
                        Nenhum cliente encontrado.
                      </p>
                    ) : (
                      <ul className="max-h-48 overflow-y-auto py-1">
                        {customers.map((c) => (
                          <li key={c.id}>
                            <button
                              type="button"
                              className="w-full px-4 py-2.5 text-left hover:bg-muted/60"
                              onClick={() =>
                                handleSelectCustomer({ id: c.id, name: c.name, phone: c.phone })
                              }
                            >
                              <p className="text-sm font-medium">{c.name}</p>
                              {c.phone && (
                                <p className="text-xs text-muted-foreground">{c.phone}</p>
                              )}
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Serviço (opcional) */}
          <div className="flex flex-col gap-1.5">
            <Label>
              Serviço{" "}
              <span className="text-xs font-normal text-muted-foreground">(opcional)</span>
            </Label>
            <div ref={serviceRef} className="relative">
              <input
                type="text"
                value={serviceQuery}
                onChange={(e) => {
                  setServiceQuery(e.target.value);
                  setSelectedServiceItem(null);
                  setServiceDropdownOpen(true);
                }}
                onFocus={() => setServiceDropdownOpen(true)}
                placeholder={servicesQuery.isLoading ? "Carregando..." : "Digite o nome do serviço"}
                disabled={servicesQuery.isLoading || createComanda.isPending}
                autoComplete="off"
                className="h-11 w-full rounded-xl border border-border/80 bg-card px-4 text-sm outline-none placeholder:text-muted-foreground focus-visible:border-primary/30 focus-visible:ring-2 focus-visible:ring-primary/20 disabled:opacity-60"
              />
              {serviceDropdownOpen && !servicesQuery.isLoading && (
                (() => {
                  const filtered = (servicesQuery.data?.services ?? [])
                    .filter((s) => {
                      if (!s.active) return false;
                      if (serviceQuery.trim() === "") return true;
                      const norm = (t: string) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
                      return norm(s.name).includes(norm(serviceQuery));
                    });
                  return filtered.length > 0 ? (
                    <ul className="absolute z-50 mt-1 max-h-48 w-full overflow-y-auto rounded-xl border border-border bg-card shadow-md">
                      {filtered.map((s) => (
                        <li key={s.id}>
                          <button
                            type="button"
                            onMouseDown={(e) => {
                              e.preventDefault();
                              setSelectedServiceItem(s);
                              setServiceQuery(s.name);
                              setServiceDropdownOpen(false);
                            }}
                            className="flex w-full items-center justify-between gap-2 px-4 py-2.5 text-left text-sm hover:bg-muted/60"
                          >
                            <span>{s.name}</span>
                            <span className="shrink-0 text-xs text-muted-foreground">
                              {s.price.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  ) : serviceQuery.trim() !== "" ? (
                    <div className="absolute z-50 mt-1 w-full rounded-xl border border-border bg-card px-4 py-3 text-sm text-muted-foreground shadow-md">
                      Nenhum serviço encontrado.
                    </div>
                  ) : null;
                })()
              )}
            </div>
          </div>

          {/* Profissional (opcional) */}
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="nova-cmd-employee">
              Profissional{" "}
              <span className="text-xs font-normal text-muted-foreground">(opcional)</span>
            </Label>
            <select
              id="nova-cmd-employee"
              value={employeePublicId}
              onChange={(e) => setEmployeePublicId(e.target.value)}
              className="h-11 rounded-xl border border-border/80 bg-card px-4 text-sm outline-none focus-visible:border-primary/30 focus-visible:ring-2 focus-visible:ring-primary/20"
              disabled={employeesQuery.isLoading || createComanda.isPending}
            >
              <option value="">Selecione um profissional...</option>
              {(employeesQuery.data?.employees ?? []).map((e) => (
                <option key={e.id} value={String(e.id)}>
                  {e.name}
                </option>
              ))}
            </select>
          </div>

          {rootError && (
            <p className="rounded-lg bg-destructive/10 px-3 py-2 text-xs text-destructive">
              {rootError}
            </p>
          )}

          <DialogFooter>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleClose}
              disabled={createComanda.isPending}
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              size="sm"
              disabled={createComanda.isPending}
            >
              {createComanda.isPending ? "Criando..." : "Criar Comanda"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
