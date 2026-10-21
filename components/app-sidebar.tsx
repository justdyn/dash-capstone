"use client"

import Image from "next/image"
import Link from "next/link"
import { usePathname } from "next/navigation"

import { NavUser } from "@/components/nav-user"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar"
import { useLayoutPrefs } from "@/hooks/use-layout-prefs"
import { useSession } from "@/hooks/use-session"
import { mainNav, isNavActive, visibleNav } from "@/lib/main-nav"
import {
  DatabaseIcon,
  FileOutputIcon,
  LayoutDashboardIcon,
  MapIcon,
} from "lucide-react"

const iconMap: Record<string, React.ComponentType<{ className?: string }>> = {
  "/": LayoutDashboardIcon,
  "/import": DatabaseIcon,
  "/mapping": MapIcon,
  "/export": FileOutputIcon,
}

export function AppSidebar({ ...props }: React.ComponentProps<typeof Sidebar>) {
  const pathname = usePathname()
  const { user } = useSession()
  const prefs = useLayoutPrefs()
  const isAdmin = user?.role === "admin"

  const items = visibleNav(isAdmin)

  return (
    <Sidebar
      {...props}
      variant={prefs.sidebar_variant}
      collapsible={prefs.sidebar_collapsible}
    >
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" asChild>
              <Link href="/">
                <Image
                  src="/logo/logo.png"
                  alt="Sistem Informasi"
                  width={32}
                  height={32}
                  className="size-8 shrink-0 rounded-lg"
                />
                <div className="grid flex-1 text-left text-sm leading-tight">
                  <span className="truncate font-medium">dash-capstone</span>
                  <span className="truncate text-xs">CPL–CPMK</span>
                </div>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Menu</SidebarGroupLabel>
          <SidebarMenu>
            {items.map((item) => {
              const Icon = iconMap[item.url] || LayoutDashboardIcon
              const active = isNavActive(pathname, item.url)
              return (
                <SidebarMenuItem key={item.title}>
                  <SidebarMenuButton
                    asChild
                    isActive={active}
                    tooltip={item.title}
                  >
                    <Link href={item.url}>
                      <Icon />
                      <span>{item.title}</span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              )
            })}
          </SidebarMenu>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter>
        <NavUser />
      </SidebarFooter>
    </Sidebar>
  )
}
