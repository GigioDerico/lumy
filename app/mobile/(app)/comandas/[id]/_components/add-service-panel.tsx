"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";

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
  const [selectedService, setSelectedService] = useState<ServiceOption | null>(null);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(!locked);
  const [isPending, setIsPending] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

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
          setServices(payload?.services ?? []);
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

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const norm = (t: string) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  const filtered = query.trim()
    ? services.filter((s) => norm(s.name).includes(norm(query)))
    : services;

  function handleSelect(service: ServiceOption) {
    setSelectedService(service);
    setQuery(service.name);
    setOpen(false);
  }

  function handleInputChange(value: string) {
    setQuery(value);
    setSelectedService(null);
    setOpen(true);
  }

  async function handleAddService() {
    if (!selectedService || isPending) return;

    setError(null);
    setIsPending(true);

    try {
      const response = await fetch(`/api/mobile/comandas/${comandaId}/items`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ servicePublicId: selectedService.publicId }),
      });
      const payload = (await response.json().catch(() => null)) as { error?: string } | null;

      if (!response.ok) {
        throw new Error(payload?.error ?? "add_service_failed");
      }

      setSelectedService(null);
      setQuery("");
      await queryClient.invalidateQueries({ queryKey: ["mobile", "comanda", comandaId] });
    } catch {
      setError("Não foi possível adicionar o serviço.");
    } finally {
      setIsPending(false);
    }
  }

  if (locked) {
    return (
      <section className="rounded-2xl border border-border bg-card p-4">
        <p className="text-sm font-semibold text-foreground">Adicionar serviço</p>
        <p className="mt-1 text-sm text-muted-foreground">
          Esta comanda está {status === "finalizada" ? "finalizada" : "cancelada"} e não aceita novos serviços.
        </p>
      </section>
    );
  }

  return (
    <section className="space-y-3 rounded-2xl border border-border bg-card p-4">
      <div>
        <p className="text-sm font-semibold text-foreground">Adicionar serviço</p>
        <p className="mt-1 text-xs text-muted-foreground">Inclua um serviço executado nesta comanda.</p>
      </div>

      <div className="space-y-1">
        <span className="text-xs font-medium text-muted-foreground">Serviço</span>
        <div ref={containerRef} className="relative">
          <input
            type="text"
            value={query}
            onChange={(e) => handleInputChange(e.target.value)}
            onFocus={() => setOpen(true)}
            placeholder={isLoading ? "Carregando serviços..." : "Digite o nome do serviço"}
            disabled={isLoading || isPending}
            autoComplete="off"
            className="min-h-11 w-full rounded-xl border border-border bg-card px-3 text-sm text-foreground outline-none placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-primary/15 disabled:bg-muted disabled:text-muted-foreground"
          />

          {open && !isLoading && filtered.length > 0 && (
            <ul className="absolute z-10 mt-1 max-h-52 w-full overflow-y-auto rounded-xl border border-border bg-card shadow-lg">
              {filtered.map((service) => (
                <li key={service.publicId}>
                  <button
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      handleSelect(service);
                    }}
                    className="flex w-full items-center justify-between px-3 py-3 text-left text-sm text-foreground hover:bg-muted active:bg-border-strong"
                  >
                    <span>{service.name}</span>
                    <span className="ml-2 shrink-0 text-xs text-muted-foreground">
                      {formatCurrency(service.price)}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}

          {open && !isLoading && query.trim() !== "" && filtered.length === 0 && (
            <div className="absolute z-10 mt-1 w-full rounded-xl border border-border bg-card px-3 py-3 text-sm text-muted-foreground shadow-lg">
              Nenhum serviço encontrado.
            </div>
          )}
        </div>
      </div>

      {error ? <p className="text-sm text-[#DC3545]">{error}</p> : null}

      <button
        type="button"
        onClick={handleAddService}
        disabled={!selectedService || isPending}
        className="flex h-12 w-full items-center justify-center rounded-xl bg-primary px-4 text-sm font-semibold text-white disabled:bg-border"
      >
        {isPending ? "Adicionando..." : "Adicionar serviço"}
      </button>
    </section>
  );
}
