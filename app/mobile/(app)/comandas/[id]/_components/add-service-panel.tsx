"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";

type ComandaStatus = "em_aberto" | "em_atendimento" | "finalizada" | "cancelada";

type ServiceOption = {
  publicId: number;
  name: string;
  price: number;
};

function formatCurrency(centavos: number) {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: 2,
  }).format(centavos / 100);
}

export function AddServicePanel({
  comandaId,
  status,
}: {
  comandaId: string;
  status: ComandaStatus;
}) {
  const queryClient = useQueryClient();
  const locked = status === "cancelada" || status === "finalizada";
  const [services, setServices] = useState<ServiceOption[]>([]);
  const [selectedService, setSelectedService] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(!locked);
  const [isPending, setIsPending] = useState(false);

  useEffect(() => {
    if (locked) return;

    let active = true;

    async function loadServices() {
      setIsLoading(true);
      setError(null);

      try {
        const response = await fetch("/api/mobile/services", { cache: "no-store" });
        const payload = (await response.json().catch(() => null)) as
          | { services?: ServiceOption[]; error?: string }
          | null;

        if (!response.ok) {
          throw new Error(payload?.error ?? "services_load_failed");
        }

        if (active) {
          const nextServices = payload?.services ?? [];
          setServices(nextServices);
          setSelectedService(nextServices[0] ? String(nextServices[0].publicId) : "");
        }
      } catch {
        if (active) setError("Não foi possível carregar os serviços.");
      } finally {
        if (active) setIsLoading(false);
      }
    }

    void loadServices();

    return () => {
      active = false;
    };
  }, [locked]);

  async function handleAddService() {
    if (!selectedService || isPending) return;

    setError(null);
    setIsPending(true);

    try {
      const response = await fetch(`/api/mobile/comandas/${comandaId}/items`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ servicePublicId: Number(selectedService) }),
      });
      const payload = (await response.json().catch(() => null)) as { error?: string } | null;

      if (!response.ok) {
        throw new Error(payload?.error ?? "add_service_failed");
      }

      await queryClient.invalidateQueries({ queryKey: ["mobile", "comanda", comandaId] });
    } catch {
      setError("Não foi possível adicionar o serviço.");
    } finally {
      setIsPending(false);
    }
  }

  if (locked) {
    return (
      <section className="rounded-2xl border border-[#E7E1DC] bg-white p-4">
        <p className="text-sm font-semibold text-[#1F2937]">Adicionar serviço</p>
        <p className="mt-1 text-sm text-[#667085]">
          Esta comanda está {status === "finalizada" ? "finalizada" : "cancelada"} e não aceita novos serviços.
        </p>
      </section>
    );
  }

  return (
    <section className="space-y-3 rounded-2xl border border-[#E7E1DC] bg-white p-4">
      <div>
        <p className="text-sm font-semibold text-[#1F2937]">Adicionar serviço</p>
        <p className="mt-1 text-xs text-[#667085]">Inclua um serviço executado nesta comanda.</p>
      </div>

      <label className="block space-y-1">
        <span className="text-xs font-medium text-[#667085]">Serviço</span>
        <select
          value={selectedService}
          onChange={(event) => setSelectedService(event.target.value)}
          disabled={isLoading || services.length === 0 || isPending}
          className="min-h-11 w-full rounded-xl border border-[#E7E1DC] bg-white px-3 text-sm text-[#1F2937] outline-none focus:border-[#6F2D5C] focus:ring-2 focus:ring-[#6F2D5C]/15 disabled:bg-[#F6F2EF] disabled:text-[#98A2B3]"
        >
          {isLoading ? <option>Carregando serviços...</option> : null}
          {!isLoading && services.length === 0 ? <option>Nenhum serviço ativo</option> : null}
          {services.map((service) => (
            <option key={service.publicId} value={service.publicId}>
              {service.name} - {formatCurrency(service.price)}
            </option>
          ))}
        </select>
      </label>

      {error ? <p className="text-sm text-[#DC3545]">{error}</p> : null}

      <button
        type="button"
        onClick={handleAddService}
        disabled={!selectedService || isLoading || isPending}
        className="flex h-12 w-full items-center justify-center rounded-xl bg-[#6F2D5C] px-4 text-sm font-semibold text-white disabled:bg-[#C9BBC4]"
      >
        {isPending ? "Adicionando..." : "Adicionar serviço"}
      </button>
    </section>
  );
}
