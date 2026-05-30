"use client";

import { useState } from "react";
import Link from "next/link";

import type { AdminSalonRow, AdminPlanRow } from "../types";
import { ApproveSalonModal } from "./approve-salon-modal";

interface SalonTableProps {
  rows: AdminSalonRow[];
  plans: Pick<AdminPlanRow, "id" | "name">[];
}

export function SalonTable({ rows, plans }: SalonTableProps) {
  const [approving, setApproving] = useState<AdminSalonRow | null>(null);

  const pending = rows.filter((r) => r.status === "pending");
  const active = rows.filter((r) => r.status === "active");

  return (
    <>
      {approving && (
        <ApproveSalonModal
          salonId={approving.id}
          salonName={approving.name}
          plans={plans}
          onClose={() => setApproving(null)}
        />
      )}

      {pending.length > 0 && (
        <section className="mb-8">
          <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-black/80">
            Aguardando aprovação
            <span className="rounded-full bg-orange-100 px-2 py-0.5 text-xs font-semibold text-orange-700">
              {pending.length}
            </span>
          </h2>
          <SalonRows rows={pending} onApprove={(row) => setApproving(row)} isPending />
        </section>
      )}

      <section>
        {pending.length > 0 && (
          <h2 className="mb-3 text-sm font-semibold text-black/80">Ativas</h2>
        )}
        {active.length === 0 ? (
          <p className="text-sm text-black/60">Nenhuma empresa ativa.</p>
        ) : (
          <SalonRows rows={active} onApprove={() => undefined} isPending={false} />
        )}
      </section>
    </>
  );
}

function SalonRows({
  rows,
  onApprove,
  isPending: isPendingSection,
}: {
  rows: AdminSalonRow[];
  onApprove: (row: AdminSalonRow) => void;
  isPending: boolean;
}) {
  if (rows.length === 0) return null;

  return (
    <>
      {/* Desktop */}
      <table className="hidden w-full border-collapse text-sm md:table">
        <thead>
          <tr className="border-b border-black/10 text-left text-xs uppercase text-black/60">
            <th className="py-2 pr-4">Empresa</th>
            <th className="py-2 pr-4">Criada em</th>
            <th className="py-2 pr-4">Plano</th>
            <th className="py-2 pr-4">Usuários</th>
            <th className="py-2 pr-4">Módulos ativos</th>
            <th className="py-2"></th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id} className="border-b border-black/5">
              <td className="py-3 pr-4 font-medium">
                {row.name}
                {isPendingSection && (
                  <span className="ml-2 rounded bg-orange-100 px-1.5 py-0.5 text-xs font-semibold text-orange-700">
                    Pendente
                  </span>
                )}
              </td>
              <td className="py-3 pr-4 text-black/70">
                {new Date(row.created_at).toLocaleDateString("pt-BR")}
              </td>
              <td className="py-3 pr-4">
                {row.plan_name ? (
                  <span className="rounded bg-[#6F2D5C]/10 px-2 py-0.5 text-xs font-medium text-[#6F2D5C]">
                    {row.plan_name}
                  </span>
                ) : (
                  <span className="text-black/40">—</span>
                )}
              </td>
              <td className="py-3 pr-4">{row.user_count}</td>
              <td className="py-3 pr-4">
                {row.modules_enabled}/{row.modules_total}
              </td>
              <td className="py-3 text-right">
                {isPendingSection ? (
                  <button
                    type="button"
                    onClick={() => onApprove(row)}
                    className="inline-flex min-h-11 items-center rounded-md bg-orange-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-orange-700"
                  >
                    Aprovar
                  </button>
                ) : (
                  <Link
                    href={`/admin/empresas/${row.id}`}
                    className="inline-flex min-h-11 items-center rounded-md bg-[#6F2D5C] px-4 py-2.5 text-white"
                  >
                    Gerenciar
                  </Link>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {/* Mobile */}
      <ul className="space-y-3 md:hidden">
        {rows.map((row) => (
          <li key={row.id} className="rounded-lg border border-black/10 bg-white p-4">
            <div className="mb-2 flex items-start justify-between gap-2">
              <p className="font-medium">{row.name}</p>
              {isPendingSection ? (
                <span className="shrink-0 rounded bg-orange-100 px-2 py-0.5 text-xs font-semibold text-orange-700">
                  Pendente
                </span>
              ) : row.plan_name ? (
                <span className="shrink-0 rounded bg-[#6F2D5C]/10 px-2 py-0.5 text-xs font-medium text-[#6F2D5C]">
                  {row.plan_name}
                </span>
              ) : null}
            </div>
            <p className="text-sm text-black/60">
              {new Date(row.created_at).toLocaleDateString("pt-BR")} ·{" "}
              {row.user_count} usuário(s) · {row.modules_enabled}/{row.modules_total} módulos
            </p>
            <div className="mt-3">
              {isPendingSection ? (
                <button
                  type="button"
                  onClick={() => onApprove(row)}
                  className="inline-flex min-h-11 items-center rounded-md bg-orange-600 px-4 py-2.5 text-sm font-medium text-white"
                >
                  Aprovar
                </button>
              ) : (
                <Link
                  href={`/admin/empresas/${row.id}`}
                  className="inline-flex min-h-11 items-center rounded-md bg-[#6F2D5C] px-4 py-2.5 text-sm text-white"
                >
                  Gerenciar
                </Link>
              )}
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
