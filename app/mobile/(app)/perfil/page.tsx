import { redirect } from "next/navigation";

import { MobileHeader } from "@/components/mobile/mobile-header";
import { logoutMobile } from "@/features/auth/actions/logout-mobile";
import { getMobileSession } from "@/lib/mobile/auth";

function getInitials(name: string | null | undefined) {
  if (!name) return "?";

  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }

  return `${parts[0]?.[0] ?? ""}${parts[parts.length - 1]?.[0] ?? ""}`.toUpperCase();
}

export default async function MobilePerfilPage() {
  const session = await getMobileSession();
  if (!session) redirect("/mobile/login");

  const employee = session.employee;

  return (
    <div>
      <MobileHeader title="Perfil" />

      <div className="space-y-4 px-4 pb-4">
        <section className="flex flex-col items-center gap-3 rounded-2xl border border-[#E7E1DC] bg-white py-6">
          <span className="flex size-16 items-center justify-center rounded-full bg-[#6F2D5C]/10 text-xl font-bold text-[#6F2D5C]">
            {getInitials(employee?.name)}
          </span>
          <div className="text-center">
            <p className="font-semibold text-[#1F2937]">{employee?.name ?? "Colaboradora"}</p>
            <p className="text-sm text-[#667085]">{session.email}</p>
          </div>
        </section>

        <section className="divide-y divide-[#E7E1DC] rounded-2xl border border-[#E7E1DC] bg-white">
          <div className="flex min-h-11 items-center justify-between gap-2 px-4 py-3">
            <span className="text-sm text-[#667085]">E-mail</span>
            <span className="max-w-[65%] truncate text-sm font-medium text-[#1F2937]">
              {session.email}
            </span>
          </div>
          <div className="flex min-h-11 items-center justify-between gap-2 px-4 py-3">
            <span className="text-sm text-[#667085]">Telefone</span>
            <span className="max-w-[65%] truncate text-sm font-medium text-[#1F2937]">
              {employee?.phone ?? "—"}
            </span>
          </div>
          <div className="flex min-h-11 items-center justify-between gap-2 px-4 py-3">
            <span className="text-sm text-[#667085]">Perfil</span>
            <span className="text-sm font-medium text-[#1F2937]">
              {session.role === "professional" ? "Profissional" : session.role}
            </span>
          </div>
        </section>

        <form action={logoutMobile}>
          <button
            type="submit"
            className="flex h-12 w-full items-center justify-center rounded-xl border border-red-200 bg-red-50 text-sm font-semibold text-red-600"
          >
            Sair da conta
          </button>
        </form>
      </div>
    </div>
  );
}
