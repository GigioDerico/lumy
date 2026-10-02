import { notFound } from "next/navigation";
import Link from "next/link";

import { isPlatformAdmin } from "@/lib/admin/is-platform-admin";
import { AdminTabs } from "@/features/admin/components/admin-tabs";
import { LumyLogo } from "@/components/lumy/logo";
import { ThemeBoundary } from "@/features/establishment-theme/components/theme-boundary";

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
    <ThemeBoundary theme="salon">
      <div className="min-h-dvh bg-[var(--lumy-cream,#FAF7F5)]">
        <header className="border-b border-black/5 bg-white">
          <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
            <Link href="/admin/empresas" className="flex items-center gap-2">
              <LumyLogo />
              <span className="text-xs font-medium text-muted-foreground">Admin da Plataforma</span>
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
    </ThemeBoundary>
  );
}
