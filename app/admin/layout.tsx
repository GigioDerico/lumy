import { notFound } from "next/navigation";
import Link from "next/link";

import { isPlatformAdmin } from "@/lib/admin/is-platform-admin";
import { AdminTabs } from "@/features/admin/components/admin-tabs";

export const dynamic = "force-dynamic";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  if (!(await isPlatformAdmin())) {
    notFound();
  }

  return (
    <div className="min-h-dvh bg-[var(--lumy-cream,#FAF7F5)]">
      <header className="border-b border-black/5 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <Link href="/admin/empresas" className="font-semibold text-[#6F2D5C]">
            Lumy · Admin da Plataforma
          </Link>
          <Link href="/dashboard" className="text-sm text-black/60 hover:text-black">
            Sair do admin
          </Link>
        </div>
        <div className="mx-auto max-w-6xl">
          <AdminTabs />
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-6 py-8">{children}</main>
    </div>
  );
}
