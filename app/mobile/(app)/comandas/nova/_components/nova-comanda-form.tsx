"use client";

import { useRouter } from "next/navigation";
import { Search, X } from "lucide-react";
import { useMemo, useState, useTransition, type FormEvent } from "react";

type CustomerOption = {
  id: string;
  name: string;
  phone: string | null;
};

type ServiceOption = {
  id: number;
  name: string;
  priceCents: number;
};

function formatCurrency(centavos: number) {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: 2,
  }).format(centavos / 100);
}

export function NovaComandaForm({
  customers,
  services,
  employeePublicId,
}: {
  customers: CustomerOption[];
  services: ServiceOption[];
  employeePublicId: number | null;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [selectedCustomer, setSelectedCustomer] = useState<CustomerOption | null>(null);
  const [customerQuery, setCustomerQuery] = useState("");
  const [isCustomerOpen, setIsCustomerOpen] = useState(false);
  const [scheduledTime, setScheduledTime] = useState("");
  const [serviceQuery, setServiceQuery] = useState("");
  const [isServiceOpen, setIsServiceOpen] = useState(false);
  const [selectedServices, setSelectedServices] = useState<number[]>([]);
  const [error, setError] = useState<string | null>(null);

  const filteredCustomers = customerQuery.trim()
    ? customers.filter((customer) =>
        `${customer.name} ${customer.phone ?? ""}`
          .toLowerCase()
          .includes(customerQuery.toLowerCase())
      )
    : customers;

  const selectedServiceItems = services.filter((service) =>
    selectedServices.includes(service.id)
  );

  const filteredServices = (serviceQuery.trim()
    ? services.filter((service) =>
        service.name.toLowerCase().includes(serviceQuery.toLowerCase())
      )
    : services
  ).filter((service) => !selectedServices.includes(service.id));

  const total = useMemo(() => {
    const selectedSet = new Set(selectedServices);
    return services
      .filter((service) => selectedSet.has(service.id))
      .reduce((sum, service) => sum + service.priceCents, 0);
  }, [selectedServices, services]);

  function selectCustomer(customer: CustomerOption) {
    setSelectedCustomer(customer);
    setCustomerQuery(customer.phone ? `${customer.name} • ${customer.phone}` : customer.name);
    setIsCustomerOpen(false);
  }

  function addService(service: ServiceOption) {
    setSelectedServices((current) =>
      current.includes(service.id) ? current : [...current, service.id]
    );
    setServiceQuery("");
    setIsServiceOpen(false);
  }

  function removeService(serviceId: number) {
    setSelectedServices((current) => current.filter((id) => id !== serviceId));
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (!selectedCustomer) {
      setError("Selecione um cliente.");
      return;
    }

    startTransition(async () => {
      const payload: {
        customerId: string;
        servicePublicIds?: number[];
        employeePublicId?: number;
        scheduledTime?: string;
      } = {
        customerId: selectedCustomer.id,
      };

      if (selectedServices.length > 0) {
        payload.servicePublicIds = selectedServices;
      }

      if (employeePublicId) {
        payload.employeePublicId = employeePublicId;
      }

      if (scheduledTime) {
        payload.scheduledTime = new Date(scheduledTime).toISOString();
      }

      const response = await fetch("/api/comandas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        setError("Não foi possível criar a comanda.");
        return;
      }

      const body = (await response.json()) as { id?: string };
      if (!body.id) {
        setError("Comanda criada, mas sem retorno de ID.");
        return;
      }

      router.push(`/mobile/comandas/${body.id}`);
      router.refresh();
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <section className="space-y-2 rounded-2xl border border-border bg-card p-4">
        <label htmlFor="customer-search" className="text-sm font-medium text-foreground">
          Cliente
        </label>
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <input
            id="customer-search"
            type="search"
            value={customerQuery}
            onChange={(event) => {
              setCustomerQuery(event.target.value);
              setSelectedCustomer(null);
              setIsCustomerOpen(true);
            }}
            onFocus={() => setIsCustomerOpen(true)}
            placeholder="Buscar cliente"
            autoComplete="off"
            className="h-12 w-full rounded-xl border border-border bg-card px-9 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/25"
          />

          {isCustomerOpen ? (
            <div className="absolute z-20 mt-1 max-h-64 w-full overflow-y-auto rounded-xl border border-border bg-card shadow-lg">
              {filteredCustomers.length === 0 ? (
                <p className="px-3 py-3 text-sm text-muted-foreground">Nenhum cliente encontrado.</p>
              ) : (
                filteredCustomers.map((customer) => (
                  <button
                    key={customer.id}
                    type="button"
                    onMouseDown={(event) => {
                      event.preventDefault();
                      selectCustomer(customer);
                    }}
                    className="flex min-h-12 w-full flex-col items-start justify-center px-3 py-2 text-left active:bg-background"
                  >
                    <span className="text-sm font-medium text-foreground">{customer.name}</span>
                    {customer.phone ? (
                      <span className="text-xs text-muted-foreground">{customer.phone}</span>
                    ) : null}
                  </button>
                ))
              )}
            </div>
          ) : null}
        </div>
      </section>

      <section className="space-y-2 rounded-2xl border border-border bg-card p-4">
        <label htmlFor="scheduled-time" className="text-sm font-medium text-foreground">
          Horário (opcional)
        </label>
        <input
          id="scheduled-time"
          type="datetime-local"
          value={scheduledTime}
          onChange={(event) => setScheduledTime(event.target.value)}
          className="h-12 w-full rounded-xl border border-border bg-card px-3 text-sm text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/25"
        />
      </section>

      <section className="rounded-2xl border border-border bg-card">
        <div className="border-b border-border px-4 py-3">
          <p className="text-sm font-semibold text-foreground">Serviços</p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Digite o nome do serviço, selecione e adicione.
          </p>
        </div>
        <div className="space-y-3 p-4">
          <label htmlFor="service-search" className="sr-only">
            Buscar serviço
          </label>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <input
              id="service-search"
              type="search"
              value={serviceQuery}
              onChange={(event) => {
                setServiceQuery(event.target.value);
                setIsServiceOpen(true);
              }}
              onFocus={() => setIsServiceOpen(true)}
              placeholder="Buscar serviço"
              autoComplete="off"
              className="h-12 w-full rounded-xl border border-border bg-card px-9 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/25"
            />

            {isServiceOpen ? (
              <div className="absolute z-20 mt-1 max-h-64 w-full overflow-y-auto rounded-xl border border-border bg-card shadow-lg">
                {filteredServices.length === 0 ? (
                  <p className="px-3 py-3 text-sm text-muted-foreground">Nenhum serviço encontrado.</p>
                ) : (
                  filteredServices.map((service) => (
                    <button
                      key={service.id}
                      type="button"
                      onMouseDown={(event) => {
                        event.preventDefault();
                        addService(service);
                      }}
                      className="flex min-h-12 w-full items-center justify-between gap-3 px-3 py-2 text-left active:bg-background"
                    >
                      <span className="min-w-0 text-sm font-medium text-foreground">
                        {service.name}
                      </span>
                      <span className="shrink-0 text-xs text-muted-foreground">
                        {formatCurrency(service.priceCents)}
                      </span>
                    </button>
                  ))
                )}
              </div>
            ) : null}
          </div>

          <div className="space-y-2">
            <p className="text-xs font-medium text-muted-foreground">Serviços selecionados</p>
            {selectedServiceItems.length === 0 ? (
              <p className="rounded-xl bg-background px-3 py-3 text-sm text-muted-foreground">
                Nenhum serviço adicionado.
              </p>
            ) : (
              selectedServiceItems.map((service) => (
                <div
                  key={service.id}
                  className="flex min-h-12 items-center justify-between gap-3 rounded-xl border border-border px-3 py-2"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-foreground">{service.name}</p>
                    <p className="text-xs text-muted-foreground">{formatCurrency(service.priceCents)}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeService(service.id)}
                    aria-label={`Remover ${service.name}`}
                    className="flex size-11 shrink-0 items-center justify-center rounded-xl text-muted-foreground active:bg-background"
                  >
                    <X className="size-4" aria-hidden="true" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      </section>

      {employeePublicId ? null : (
        <p className="rounded-xl bg-amber-50 px-4 py-2.5 text-sm text-amber-700">
          Profissional não vinculada ao usuário atual. A comanda será criada sem itens.
        </p>
      )}

      <section className="rounded-2xl border border-border bg-card p-4">
        <div className="flex items-center justify-between">
          <span className="text-sm text-muted-foreground">Total inicial</span>
          <span className="text-lg font-bold text-foreground">{formatCurrency(total)}</span>
        </div>
      </section>

      {error ? <p className="rounded-xl bg-red-50 px-4 py-2.5 text-sm text-red-700">{error}</p> : null}

      <button
        type="submit"
        disabled={isPending}
        className="flex h-12 w-full items-center justify-center rounded-xl bg-primary text-sm font-semibold text-white disabled:opacity-60"
      >
        {isPending ? "Criando..." : "Criar comanda"}
      </button>
    </form>
  );
}
