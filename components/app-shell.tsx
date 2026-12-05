"use client"

import * as React from "react"
import { usePathname, useRouter } from "next/navigation"

import { AppSidebar } from "@/components/app-sidebar"
import { LayoutControls } from "@/components/layout-controls"
import { NavUser } from "@/components/nav-user"
import { SearchDialog } from "@/components/search-dialog"
import { ThemeSwitcher } from "@/components/theme-switcher"
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbList,
  BreadcrumbPage,
} from "@/components/ui/breadcrumb"
import { Separator } from "@/components/ui/separator"
import {
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar"
import { Skeleton } from "@/components/ui/skeleton"
import { useLayoutPrefs } from "@/hooks/use-layout-prefs"
import { useSession } from "@/hooks/use-session"
import { routeTitle } from "@/lib/route-title"
import { cn } from "@/lib/utils"

export function AppShell({
  defaultOpen,
  children,
}: {
  defaultOpen: boolean
  children: React.ReactNode
}) {
  const { user, loading } = useSession()
  const router = useRouter()
  const pathname = usePathname()

  const prefs = useLayoutPrefs()
  const sticky = prefs.navbar_style === "sticky"
  const centered = prefs.content_layout === "centered"

  React.useEffect(() => {
    if (!loading && !user) router.replace("/login")
  }, [loading, user, router])

  React.useEffect(() => {
    const root = document.documentElement
    root.dataset.sidebarVariant = prefs.sidebar_variant
    root.dataset.sidebarCollapsible = prefs.sidebar_collapsible
    root.dataset.contentLayout = prefs.content_layout
    root.dataset.navbarStyle = prefs.navbar_style
  }, [prefs])

  if (loading || !user) {
    return (
      <div className="flex min-h-[100dvh] flex-col gap-4 p-6">
        <Skeleton className="h-10 w-48" />
        <Skeleton className="h-40 w-full" />
      </div>
    )
  }

  const title = routeTitle(pathname)

  return (
    <SidebarProvider defaultOpen={defaultOpen} style={{ "--sidebar-width": "17rem" } as React.CSSProperties}>
      <a href="#main-content" className="sr-only focus:not-sr-only focus:absolute focus:start-2 focus:top-2 focus:z-50 focus:rounded-md focus:bg-background focus:p-2">
        Lewati ke konten utama
      </a>
      <AppSidebar />
      <SidebarInset className="min-w-0" role="presentation">
        <header
          className={cn(
            "flex h-12 shrink-0 items-center gap-2 border-b",
            sticky && "sticky top-0 z-50 border-border bg-background/50 backdrop-blur-md"
          )}
        >
          <div className="flex w-full items-center justify-between px-4 lg:px-6">
            <div className="flex min-w-0 items-center gap-1 lg:gap-2">
              <SidebarTrigger className="-ml-1" aria-label="Buka atau tutup bilah sisi" />
              <Separator
                orientation="vertical"
                className="mr-2 data-vertical:h-4 data-vertical:self-auto"
              />
              <Breadcrumb className="hidden min-w-0 md:block">
                <BreadcrumbList>
                  <BreadcrumbItem>
                    <BreadcrumbPage>{title}</BreadcrumbPage>
                  </BreadcrumbItem>
                </BreadcrumbList>
              </Breadcrumb>
              <SearchDialog />
            </div>
            <div className="flex items-center gap-2">
              <LayoutControls />
              <ThemeSwitcher />
              <NavUser header />
            </div>
          </div>
        </header>
        <main
          id="main-content"
          tabIndex={-1}
          className={cn(
            "flex w-full min-w-0 flex-1 flex-col gap-4 p-4 md:p-6",
            centered && "mx-auto max-w-screen-2xl"
          )}
        >
          {children}
        </main>
      </SidebarInset>
    </SidebarProvider>
  )
}
