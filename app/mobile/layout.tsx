import type { Metadata, Viewport } from "next";
import Script from "next/script";
import { getMobileSession } from "@/lib/mobile/auth";
import { getEstablishmentTheme } from "@/features/establishment-theme/server/get-establishment-theme";
import { THEME_CATALOG } from "@/features/establishment-theme/theme";

export const metadata: Metadata = {
  title: {
    default: "Lumy",
    template: "%s · Lumy",
  },
  description: "App profissional Lumy.",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Lumy",
  },
  formatDetection: {
    telephone: false,
  },
};

export async function generateViewport(): Promise<Viewport> {
  const session = await getMobileSession();
  const theme = session
    ? await getEstablishmentTheme(session.salonId)
    : "salon";

  return {
    // Installation icons and manifest stay institutional; browser chrome follows the tenant.
    themeColor: THEME_CATALOG[theme].colors.primary,
    width: "device-width",
    initialScale: 1,
    maximumScale: 5,
    userScalable: true,
    viewportFit: "cover",
  };
}

export default function MobileLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <Script
        id="sw-register"
        strategy="afterInteractive"
        dangerouslySetInnerHTML={{
          __html: `if ('serviceWorker' in navigator) { navigator.serviceWorker.register('/sw.js', { scope: '/mobile' }); }`,
        }}
      />
      <div className="min-h-dvh mx-auto w-full max-w-[480px] md:max-w-none">
        {children}
      </div>
    </>
  );
}
