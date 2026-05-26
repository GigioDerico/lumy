import Link from "next/link";
import type { AdminSalonRow } from "../types";

export function SalonTable({ rows }: { rows: AdminSalonRow[] }) {
  if (rows.length === 0) {
    return <p className="text-sm text-black/60">Nenhuma empresa cadastrada.</p>;
  }
  return (
    <table className="w-full border-collapse text-sm">
      <thead>
        <tr className="border-b border-black/10 text-left text-xs uppercase text-black/60">
          <th className="py-2 pr-4">Empresa</th>
          <th className="py-2 pr-4">Criada em</th>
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
            <td className="py-3 pr-4">{row.user_count}</td>
            <td className="py-3 pr-4">
              {row.modules_enabled}/{row.modules_total}
            </td>
            <td className="py-3 text-right">
              <Link
                href={`/admin/empresas/${row.id}`}
                className="rounded-md bg-[#6F2D5C] px-3 py-1.5 text-white"
              >
                Gerenciar
              </Link>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
