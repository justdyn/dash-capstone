import { cookies } from "next/headers"

import { AppShell } from "@/components/app-shell"
import { SIDEBAR_COOKIE_NAME, sidebarOpenFromCookie } from "@/lib/sidebar-state"

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const jar = await cookies()
  const defaultOpen = sidebarOpenFromCookie(jar.get(SIDEBAR_COOKIE_NAME)?.value)
  return <AppShell defaultOpen={defaultOpen}>{children}</AppShell>
}
