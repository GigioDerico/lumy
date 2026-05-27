import Link from "next/link";
import type { AdminSalonRow } from "../types";

export function SalonTable({ rows }: { rows: AdminSalonRow[] }) {
  if (rows.length === 0) {
    return <p className="text-sm text-black/60">Nenhuma empresa cadastrada.</p>;
  }
  return (
    <>
      {/* Desktop: tabela */}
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
              <td className="py-3 pr-4 font-medium">{row.name}</td>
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
                <Link
                  href={`/admin/empresas/${row.id}`}
                  className="inline-flex min-h-11 items-center rounded-md bg-[#6F2D5C] px-4 py-2.5 text-white"
                >
                  Gerenciar
                </Link>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {/* Mobile: cards */}
      <ul className="space-y-3 md:hidden">
        {rows.map((row) => (
          <li key={row.id} className="rounded-lg border border-black/10 bg-white p-4">
            <div className="mb-2 flex items-start justify-between gap-2">
              <p className="font-medium">{row.name}</p>
              {row.plan_name ? (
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
              <Link
                href={`/admin/empresas/${row.id}`}
                className="inline-flex min-h-11 items-center rounded-md bg-[#6F2D5C] px-4 py-2.5 text-sm text-white"
              >
                Gerenciar
              </Link>
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
