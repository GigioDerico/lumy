import { redirect } from "next/navigation";

import { BottomNav } from "@/components/mobile/bottom-nav";
import { MobileSessionProvider } from "@/components/mobile/mobile-session-provider";
import { RealtimeSubscriber } from "@/components/shared/realtime-subscriber";
import { getMobileSession } from "@/lib/mobile/auth";
import { getEstablishmentTheme } from "@/features/establishment-theme/server/get-establishment-theme";
import { ThemeBoundary } from "@/features/establishment-theme/components/theme-boundary";
import { DocumentThemeSync } from "@/features/establishment-theme/components/document-theme-sync";
import { ThemeRefresh } from "@/features/establishment-theme/components/theme-refresh";

export default async function MobileAppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getMobileSession();

  if (!session) {
    redirect("/mobile/login");
  }
  const theme = await getEstablishmentTheme(session.salonId);

  return (
    <ThemeBoundary theme={theme}>
      <DocumentThemeSync theme={theme} />
      <ThemeRefresh />
      <MobileSessionProvider session={session}>
        <div className="mx-auto min-h-dvh w-full max-w-[480px] bg-background md:max-w-none">
          <RealtimeSubscriber salonId={session.salonId} />
          <div className="pb-20">{children}</div>
          <BottomNav />
        </div>
      </MobileSessionProvider>
    </ThemeBoundary>
  );
}
