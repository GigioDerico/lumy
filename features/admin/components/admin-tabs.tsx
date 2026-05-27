"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  { label: "Empresas", href: "/admin/empresas" },
  { label: "Planos",   href: "/admin/planos" },
] as const;

export function AdminTabs() {
  const pathname = usePathname();
  return (
    <nav className="flex gap-1 border-b border-black/10 px-6">
      {TABS.map((tab) => {
        const active = pathname.startsWith(tab.href);
        return (
          <Link
            key={tab.href}
            href={tab.href}
            className={[
              "px-4 py-3 text-sm font-medium transition-colors",
              active
                ? "border-b-2 border-[#6F2D5C] text-[#6F2D5C]"
                : "text-black/60 hover:text-black",
            ].join(" ")}
          >
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}
