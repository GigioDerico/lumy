import { Skeleton } from "@/components/ui/skeleton";

// Shared loading boundary for all (dashboard) routes.
// Renders an instant skeleton on navigation so soft-nav no longer blocks on the
// server render (auth + data roundtrips) before showing anything.
export default function DashboardLoading() {
  return (
    <section className="mx-auto flex w-full max-w-6xl flex-col gap-4 md:gap-6">
      <header className="flex flex-col gap-2">
        <Skeleton className="h-8 w-48 md:h-9 md:w-64" />
        <Skeleton className="h-4 w-64 md:w-80" />
      </header>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:gap-6 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-[120px] rounded-2xl" />
        ))}
      </div>

      <div className="flex flex-col gap-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <Skeleton key={i} className="h-16 w-full rounded-xl" />
        ))}
      </div>
    </section>
  );
}
