import { notFound } from "next/navigation";
import Link from "next/link";

import { isPlatformAdmin } from "@/lib/admin/is-platform-admin";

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
          <Link href="/admin" className="font-semibold text-[#6F2D5C]">
            Lumy · Admin da Plataforma
          </Link>
          <nav className="flex gap-4 text-sm">
            <Link href="/admin">Empresas</Link>
            <Link href="/dashboard">Sair do admin</Link>
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-6 py-8">{children}</main>
    </div>
  );
}
