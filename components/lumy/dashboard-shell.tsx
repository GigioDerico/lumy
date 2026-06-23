"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import {
  ArrowLeftRight,
  Calendar,
  CalendarClock,
  ClipboardList,
  CreditCard,
  DatabaseZap,
  DollarSign,
  Grid3X3,
  Menu,
  Package,
  Search,
  Settings,
  ShoppingBag,
  Tag,
  TrendingDown,
  User,
  Users,
  Wallet,
  X,
} from "lucide-react";

import { LogoutButton } from "@/features/auth/components/logout-button";
import { NotificationBell } from "@/features/appointments/components/notification-bell";
import { ModuleGuard } from "@/features/modules/components/module-guard";
import { LumyLogo } from "@/components/lumy/logo";
import { cn } from "@/lib/utils";

type DashboardShellProps = {
  children: React.ReactNode;
  userName: string;
  userRole: string;
  viewerRole?: "admin" | "professional" | "receptionist" | null;
  salonId?: string | null;
};

type NavItem = {
  href: string;
  label: string;
  icon: React.ElementType;
  moduleKey?: string;
};

const navItems: NavItem[] = [
  { href: "/dashboard", label: "Visão geral", icon: ClipboardList },
  { href: "/agenda", label: "Agenda", icon: Calendar },
  { href: "/comandas", label: "Comandas", icon: ClipboardList },
  { href: "/clientes", label: "Clientes", icon: Users },
  { href: "/funcionarios", label: "Colaboradores", icon: User },
];

const catalogNavItems: NavItem[] = [
  { href: "/categorias", label: "Categorias", icon: Grid3X3 },
  { href: "/servicos", label: "Serviços", icon: Tag },
  { href: "/pacotes", label: "Pacotes", icon: Package, moduleKey: "pacotes" },
];

const adminNavItems: NavItem[] = [
  { href: "/usuarios", label: "Usuários", icon: Settings },
  { href: "/agendamento", label: "Parâmetros de agendamento", icon: CalendarClock },
  { href: "/importar-dados", label: "Importar dados", icon: DatabaseZap, moduleKey: "importacao" },
];

const financeNavItems: NavItem[] = [
  { href: "/vendas",        label: "Vendas",          icon: ShoppingBag,    moduleKey: "vendas"      },
  { href: "/caixa",         label: "Caixa",           icon: Wallet                                   },
  { href: "/pagamentos",    label: "Pagamentos",      icon: CreditCard,     moduleKey: "pagamentos"  },
  { href: "/fluxo-caixa",   label: "Fluxo de Caixa", icon: ArrowLeftRight, moduleKey: "fluxo-caixa" },
  { href: "/despesas",      label: "Despesas",        icon: TrendingDown,   moduleKey: "despesas"    },
  { href: "/pagamento",     label: "Comissões",       icon: DollarSign,     moduleKey: "pagamentos"  },
  { href: "/vales",         label: "Vales",           icon: Wallet,         moduleKey: "vales"       },
];

export function DashboardShell({
  children,
  userName,
  userRole,
  viewerRole,
  salonId,
}: DashboardShellProps) {
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Estados de UI do item de menu: hover (slide + accent), foco (ring) e clique (active: scale/press).
  const navLinkClass = (isActive: boolean) =>
    cn(
      "group relative flex min-h-11 items-center gap-3 overflow-hidden rounded-md px-3 py-2 text-sm font-medium",
      "transition-all duration-200 ease-out",
      "before:absolute before:left-0 before:top-1/2 before:h-5 before:w-1 before:-translate-y-1/2 before:rounded-full before:bg-primary before:transition-opacity before:duration-200",
      "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 focus-visible:ring-offset-1 focus-visible:ring-offset-card",
      "active:scale-[0.98]",
      isActive
        ? "bg-primary/10 text-primary before:opacity-100 active:bg-primary/15"
        : "text-foreground before:opacity-0 hover:translate-x-0.5 hover:bg-muted/60 hover:text-foreground active:bg-muted"
    );

  // Ícone acompanha o hover do item (escala suave).
  const navIconClass = "size-4 shrink-0 transition-transform duration-200 group-hover:scale-110";

  return (
    <div className="flex min-h-screen bg-background">
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-20 bg-black/20 backdrop-blur-sm lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-30 flex w-64 flex-col border-r border-border bg-card transition-transform duration-300 ease-in-out lg:static lg:translate-x-0",
          mobileMenuOpen ? "translate-x-0" : "-translate-x-full"
        )}
      >
        <div className="flex h-16 items-center justify-between border-b border-border px-6">
          <LumyLogo />
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="inline-flex size-11 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted lg:hidden"
          >
            <X className="size-4" />
          </button>
        </div>

        <nav className="flex-1 space-y-4 overflow-y-auto px-4 pb-2 pt-6">
          <p className="px-2 text-[11px] font-semibold tracking-[0.08em] text-muted-foreground uppercase">
            Operação
          </p>
          <div className="space-y-1">
            {navItems
              .filter((item) =>
                viewerRole === "receptionist" || viewerRole === "professional"
                  ? item.href !== "/funcionarios"
                  : true
              )
              .map((item) => {
                const Icon = item.icon;
                const isActive = pathname === item.href;

                const link = (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className={navLinkClass(isActive)}
                  >
                    <Icon className={navIconClass} />
                    {item.label}
                  </Link>
                );
                return item.moduleKey ? (
                  <ModuleGuard key={item.href} moduleKey={item.moduleKey}>
                    {link}
                  </ModuleGuard>
                ) : link;
              })}
          </div>

          {/* Seção CATÁLOGO — oculta para recepcionista e profissional */}
          {viewerRole !== "receptionist" && viewerRole !== "professional" && (
            <div className="space-y-1">
              <p className="px-2 text-[11px] font-semibold tracking-[0.08em] text-muted-foreground uppercase">
                Catálogo
              </p>
              {catalogNavItems.map((item) => {
                const Icon = item.icon;
                const isActive = pathname === item.href || pathname.startsWith(`${item.href}/`);

                const link = (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className={navLinkClass(isActive)}
                  >
                    <Icon className={navIconClass} />
                    {item.label}
                  </Link>
                );
                return item.moduleKey ? (
                  <ModuleGuard key={item.href} moduleKey={item.moduleKey}>
                    {link}
                  </ModuleGuard>
                ) : link;
              })}
            </div>
          )}

          {viewerRole === "admin" && (
            <div className="space-y-1">
              <p className="px-2 text-[11px] font-semibold tracking-[0.08em] text-muted-foreground uppercase">
                Administração
              </p>
              {adminNavItems.map((item) => {
                const Icon = item.icon;
                const isActive = pathname === item.href || pathname.startsWith(`${item.href}/`);

                const link = (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className={navLinkClass(isActive)}
                  >
                    <Icon className={navIconClass} />
                    {item.label}
                  </Link>
                );
                return item.moduleKey ? (
                  <ModuleGuard key={item.href} moduleKey={item.moduleKey}>
                    {link}
                  </ModuleGuard>
                ) : link;
              })}
            </div>
          )}

          {/* Seção FINANCEIRO */}
          <div className="space-y-1">
            <p className="px-2 text-[11px] font-semibold tracking-[0.08em] text-muted-foreground uppercase">
              Financeiro
            </p>
            {financeNavItems
              .filter((item) => {
                if (viewerRole === "receptionist") return item.href === "/caixa";
                if (viewerRole === "professional") return item.href === "/pagamento" || item.href === "/vales";
                return true;
              })
              .map((item) => {
              const Icon = item.icon;
              const isActive =
                pathname === item.href || pathname.startsWith(item.href + "/");
              const link = (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className={navLinkClass(isActive)}
                >
                  <Icon className={navIconClass} />
                  {item.label}
                </Link>
              );
              return item.moduleKey ? (
                <ModuleGuard key={item.href} moduleKey={item.moduleKey}>
                  {link}
                </ModuleGuard>
              ) : link;
            })}
          </div>
        </nav>

        <div className="border-t border-border px-4 py-3 sm:hidden">
          <Link
            href="/perfil"
            onClick={() => setMobileMenuOpen(false)}
            className="flex items-center gap-3 rounded-md px-3 py-2 transition-colors hover:bg-muted/60"
          >
            <span className="flex size-9 items-center justify-center rounded-full bg-primary text-xs font-semibold text-primary-foreground">
              {userName.slice(0, 2).toUpperCase()}
            </span>
            <div className="min-w-0 leading-tight">
              <p className="truncate text-sm font-medium">{userName}</p>
              <p className="text-xs text-muted-foreground">{userRole}</p>
            </div>
          </Link>
          <div className="mt-2">
            <LogoutButton className="w-full justify-start rounded-md px-3" />
          </div>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-border bg-card px-4 md:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="inline-flex size-11 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted lg:hidden"
            >
              <Menu className="size-4" />
            </button>
            <div className="flex items-center gap-3 rounded-full border border-border bg-muted px-4 py-2 text-sm text-muted-foreground">
              <Search className="size-4" />
              <span className="hidden sm:inline">Buscar comandas, clientes ou serviços</span>
              <span className="sm:hidden">Buscar</span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {salonId && (viewerRole === "admin" || viewerRole === "receptionist") ? (
              <NotificationBell salonId={salonId} />
            ) : null}

            <div className="hidden items-center gap-3 border-l border-border pl-3 sm:flex">
              <Link
                href="/perfil"
                className="flex items-center gap-3 rounded-md px-2 py-1 transition-opacity hover:opacity-75"
              >
                <span className="flex size-9 items-center justify-center rounded-full bg-primary text-xs font-semibold text-primary-foreground">
                  {userName.slice(0, 2).toUpperCase()}
                </span>
                <div className="leading-tight">
                  <p className="text-sm font-medium">{userName}</p>
                  <p className="text-xs text-muted-foreground">{userRole}</p>
                </div>
              </Link>
              <LogoutButton />
            </div>
          </div>
        </header>

        <main className="flex-1 bg-muted/30 p-4 md:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
