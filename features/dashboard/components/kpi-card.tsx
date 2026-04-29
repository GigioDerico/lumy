import { ArrowUpRight, ArrowDownRight, type LucideIcon } from "lucide-react";

interface KpiCardProps {
  title: string;
  value: string;
  icon: LucideIcon;
  trend?: string;
  trendDirection?: "up" | "down" | "neutral";
  subtitle?: string;
}

export function KpiCard({
  title,
  value,
  icon: Icon,
  trend,
  trendDirection = "up",
  subtitle,
}: KpiCardProps) {
  const trendColor =
    trendDirection === "up"
      ? "text-[#16A34A]"
      : trendDirection === "down"
        ? "text-destructive"
        : "text-muted-foreground";

  const TrendIcon = trendDirection === "down" ? ArrowDownRight : ArrowUpRight;

  return (
    <article className="rounded-2xl border border-border/60 bg-card p-4 shadow-sm transition-shadow hover:shadow-md md:p-6">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">{title}</p>
        <span className="flex size-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <Icon className="size-4" />
        </span>
      </div>
      <p className="mt-4 text-2xl font-semibold tracking-tight md:text-3xl">{value}</p>
      {trend && (
        <p className={`mt-1 inline-flex items-center gap-1 text-xs font-semibold ${trendColor}`}>
          <TrendIcon className="size-3.5" />
          {trend}
          {subtitle && (
            <span className="font-normal text-muted-foreground">{subtitle}</span>
          )}
        </p>
      )}
    </article>
  );
}
