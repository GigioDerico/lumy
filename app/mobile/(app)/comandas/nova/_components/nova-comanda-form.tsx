"use client";

import { useRouter } from "next/navigation";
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
  const [customerId, setCustomerId] = useState("");
  const [scheduledTime, setScheduledTime] = useState("");
  const [selectedServices, setSelectedServices] = useState<number[]>([]);
  const [error, setError] = useState<string | null>(null);

  const total = useMemo(() => {
    const selectedSet = new Set(selectedServices);
    return services
      .filter((service) => selectedSet.has(service.id))
      .reduce((sum, service) => sum + service.priceCents, 0);
  }, [selectedServices, services]);

  function toggleService(serviceId: number) {
    setSelectedServices((current) =>
      current.includes(serviceId)
        ? current.filter((id) => id !== serviceId)
        : [...current, serviceId]
    );
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (!customerId) {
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
        customerId,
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
      <section className="space-y-2 rounded-2xl border border-[#E7E1DC] bg-white p-4">
        <label htmlFor="customer" className="text-sm font-medium text-[#1F2937]">
          Cliente
        </label>
        <select
          id="customer"
          value={customerId}
          onChange={(event) => setCustomerId(event.target.value)}
          className="h-12 w-full rounded-xl border border-[#E7E1DC] bg-white px-3 text-sm text-[#1F2937] focus:border-[#6F2D5C] focus:outline-none focus:ring-2 focus:ring-[#6F2D5C]/25"
        >
          <option value="">Selecione</option>
          {customers.map((customer) => (
            <option key={customer.id} value={customer.id}>
              {customer.name}
              {customer.phone ? ` • ${customer.phone}` : ""}
            </option>
          ))}
        </select>
      </section>

      <section className="space-y-2 rounded-2xl border border-[#E7E1DC] bg-white p-4">
        <label htmlFor="scheduled-time" className="text-sm font-medium text-[#1F2937]">
          Horário (opcional)
        </label>
        <input
          id="scheduled-time"
          type="datetime-local"
          value={scheduledTime}
          onChange={(event) => setScheduledTime(event.target.value)}
          className="h-12 w-full rounded-xl border border-[#E7E1DC] bg-white px-3 text-sm text-[#1F2937] focus:border-[#6F2D5C] focus:outline-none focus:ring-2 focus:ring-[#6F2D5C]/25"
        />
      </section>

      <section className="rounded-2xl border border-[#E7E1DC] bg-white">
        <div className="border-b border-[#E7E1DC] px-4 py-3">
          <p className="text-sm font-semibold text-[#1F2937]">Serviços</p>
          <p className="mt-0.5 text-xs text-[#667085]">
            Selecione um ou mais serviços para abrir com valores iniciais.
          </p>
        </div>
        <div className="divide-y divide-[#E7E1DC]">
          {services.length === 0 ? (
            <p className="px-4 py-3 text-sm text-[#667085]">Sem serviços ativos.</p>
          ) : (
            services.map((service) => {
              const checked = selectedServices.includes(service.id);
              return (
                <label
                  key={service.id}
                  className="flex min-h-11 cursor-pointer items-center justify-between gap-3 px-4 py-3"
                >
                  <span className="min-w-0 text-sm text-[#1F2937]">{service.name}</span>
                  <div className="flex items-center gap-3">
                    <span className="shrink-0 text-xs font-medium text-[#667085]">
                      {formatCurrency(service.priceCents)}
                    </span>
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleService(service.id)}
                      className="size-5 accent-[#6F2D5C]"
                    />
                  </div>
                </label>
              );
            })
          )}
        </div>
      </section>

      {employeePublicId ? null : (
        <p className="rounded-xl bg-amber-50 px-4 py-2.5 text-sm text-amber-700">
          Profissional não vinculada ao usuário atual. A comanda será criada sem itens.
        </p>
      )}

      <section className="rounded-2xl border border-[#E7E1DC] bg-white p-4">
        <div className="flex items-center justify-between">
          <span className="text-sm text-[#667085]">Total inicial</span>
          <span className="text-lg font-bold text-[#1F2937]">{formatCurrency(total)}</span>
        </div>
      </section>

      {error ? <p className="rounded-xl bg-red-50 px-4 py-2.5 text-sm text-red-700">{error}</p> : null}

      <button
        type="submit"
        disabled={isPending}
        className="flex h-12 w-full items-center justify-center rounded-xl bg-[#6F2D5C] text-sm font-semibold text-white disabled:opacity-60"
      >
        {isPending ? "Criando..." : "Criar comanda"}
      </button>
    </form>
  );
}
