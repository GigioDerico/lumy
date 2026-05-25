import type { Metadata, Viewport } from "next";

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

export const viewport: Viewport = {
  themeColor: "#6F2D5C",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
};

export default function MobileLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-dvh bg-[var(--lumy-cream,#FAF7F5)] mx-auto w-full max-w-[480px] md:max-w-none">
      {children}
    </div>
  );
}
