import { ThemeBoundary } from "@/features/establishment-theme/components/theme-boundary";

export default function MobileAuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <ThemeBoundary theme="salon">
      <div className="flex min-h-dvh flex-col px-6 pt-[max(env(safe-area-inset-top),2.5rem)] pb-[max(env(safe-area-inset-bottom),2rem)]">
        {children}
      </div>
    </ThemeBoundary>
  );
}
