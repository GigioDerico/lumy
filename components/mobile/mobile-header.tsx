import Link from "next/link";

type MobileHeaderProps = {
  title: string;
  subtitle?: string;
  backHref?: string;
  rightSlot?: React.ReactNode;
};

export function MobileHeader({ title, subtitle, backHref, rightSlot }: MobileHeaderProps) {
  return (
    <header className="sticky top-0 z-30 bg-background/95 px-4 pt-[max(env(safe-area-inset-top),0.75rem)] pb-3 backdrop-blur">
      <div className="flex items-center gap-3">
        {backHref ? (
          <Link
            href={backHref}
            aria-label="Voltar"
            className="-ml-2 flex h-11 w-11 items-center justify-center rounded-full text-foreground"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="h-5 w-5">
              <path d="M15 18l-6-6 6-6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </Link>
        ) : null}

        <div className="min-w-0 flex-1">
          <h1 className="truncate text-lg font-semibold text-foreground">{title}</h1>
          {subtitle ? (
            <p className="truncate text-xs text-muted-foreground">{subtitle}</p>
          ) : null}
        </div>

        {rightSlot ? <div className="flex items-center">{rightSlot}</div> : null}
      </div>
    </header>
  );
}
