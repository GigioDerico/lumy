"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Bell,
  Calendar,
  ChevronDown,
  ClipboardList,
  Scissors,
  Search,
  Sparkles,
  User,
  Users,
} from "lucide-react";

import { LogoutButton } from "@/features/auth/components/logout-button";
import { cn } from "@/lib/utils";

type DashboardShellProps = {
  children: React.ReactNode;
  userName: string;
  userRole: string;
};

const navItems = [
  { href: "/dashboard", label: "Visão geral", icon: ClipboardList },
  { href: "/agenda", label: "Agenda", icon: Calendar },
  { href: "/recepcao", label: "Recepção", icon: Sparkles },
  { href: "/clientes", label: "Clientes", icon: Users },
  { href: "/funcionarios", label: "Funcionários", icon: User },
  { href: "/services", label: "Serviços", icon: Scissors },
];

export function DashboardShell({
  children,
  userName,
  userRole,
}: DashboardShellProps) {
  const pathname = usePathname();

  return (
    <div className="flex min-h-screen bg-background">
      <aside className="hidden w-64 flex-col border-r border-border bg-card lg:flex">
        <div className="flex h-16 items-center gap-3 border-b border-border px-6">
          <span className="flex size-8 items-center justify-center rounded-md bg-primary text-primary-foreground">
            <Sparkles className="size-4" />
          </span>
          <span className="text-xl font-bold tracking-tight">Lumy</span>
        </div>

        <nav className="space-y-4 px-4 py-6">
          <p className="px-2 text-[11px] font-semibold tracking-[0.08em] text-muted-foreground uppercase">
            Operação
          </p>
          <div className="space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = pathname === item.href;

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors",
                    isActive
                      ? "bg-primary/10 text-primary"
                      : "text-foreground hover:bg-muted/60"
                  )}
                >
                  <Icon className="size-4" />
                  {item.label}
                </Link>
              );
            })}
          </div>
        </nav>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-border bg-card px-4 sm:px-6">
          <div className="flex items-center gap-3 rounded-full border border-border bg-muted px-4 py-2 text-sm text-muted-foreground">
            <Search className="size-4" />
            <span className="hidden sm:inline">Buscar comandas, clientes ou serviços</span>
            <span className="sm:hidden">Buscar</span>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              className="hidden items-center gap-2 rounded-full border border-border px-3 py-2 text-xs font-semibold text-muted-foreground transition-colors hover:bg-muted sm:inline-flex"
            >
              Trocar unidade
              <ChevronDown className="size-3.5" />
            </button>

            <button
              type="button"
              className="inline-flex size-9 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted"
            >
              <Bell className="size-4" />
            </button>

            <div className="hidden items-center gap-3 border-l border-border pl-3 sm:flex">
              <span className="flex size-9 items-center justify-center rounded-full bg-primary text-xs font-semibold text-primary-foreground">
                {userName.slice(0, 2).toUpperCase()}
              </span>
              <div className="leading-tight">
                <p className="text-sm font-medium">{userName}</p>
                <p className="text-xs text-muted-foreground">{userRole}</p>
              </div>
              <LogoutButton />
            </div>
          </div>
        </header>

        <main className="flex-1 bg-muted/30 p-6 sm:p-8">{children}</main>
      </div>
    </div>
  );
}
