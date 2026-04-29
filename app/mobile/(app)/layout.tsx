import { redirect } from "next/navigation";

import { BottomNav } from "@/components/mobile/bottom-nav";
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
    <>
      <div className="pb-20">{children}</div>
      <BottomNav />
    </>
  );
}
