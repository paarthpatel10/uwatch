import { cookies } from "next/headers";
import type { ReactNode } from "react";
import { AppShell } from "@/components/shell/app-shell";
import { SampleBanner } from "@/features/library/sample-banner";
import { requireUser } from "@/services/auth/session";
import { getLibrary } from "@/services/library/queries";

export default async function AppLayout({ children }: { children: ReactNode }) {
  const [user, jar] = await Promise.all([requireUser(), cookies()]);
  const hasSamples = (await getLibrary(user.id)).some((item) => item.isSample);
  return (
    <AppShell initiallyCollapsed={jar.get("uwatch_sidebar")?.value === "collapsed"}>
      {children}
      {hasSamples && <SampleBanner />}
    </AppShell>
  );
}
