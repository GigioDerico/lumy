import { redirect } from "next/navigation";

import { BottomNav } from "@/components/mobile/bottom-nav";
import { MobileSessionProvider } from "@/components/mobile/mobile-session-provider";
import { RealtimeSubscriber } from "@/components/shared/realtime-subscriber";
import { getMobileSession } from "@/lib/mobile/auth";

export default async function MobileAppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getMobileSession();

  if (!session) {
    redirect("/mobile/login");
  }

  return (
    <MobileSessionProvider session={session}>
      <RealtimeSubscriber salonId={session.salonId} />
      <div className="pb-20">{children}</div>
      <BottomNav />
    </MobileSessionProvider>
  );
}
