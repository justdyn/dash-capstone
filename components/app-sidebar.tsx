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
import { isNavActive, visibleNav } from "@/lib/main-nav"
import {
  DatabaseIcon,
  FileOutputIcon,
  LayoutDashboardIcon,
  NetworkIcon,
  UserCogIcon,
  UsersIcon,
} from "lucide-react"

const iconMap: Record<string, React.ComponentType<{ className?: string }>> = {
  "/": LayoutDashboardIcon,
  "/students": UsersIcon,
  "/import": DatabaseIcon,
  "/mapping": NetworkIcon,
  "/export": FileOutputIcon,
  "/users": UserCogIcon,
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
        {(() => {
          const groups: { label: string; items: typeof items }[] = []
          items.forEach((item) => {
            const existing = groups.find((g) => g.label === item.group)
            if (existing) existing.items.push(item)
            else groups.push({ label: item.group, items: [item] })
          })
          return groups.map((group) => (
            <SidebarGroup key={group.label}>
              <SidebarGroupLabel>{group.label}</SidebarGroupLabel>
              <SidebarMenu>
                {group.items.map((item) => {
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
          ))
        })()}
      </SidebarContent>
      <SidebarFooter>
        <NavUser />
      </SidebarFooter>
    </Sidebar>
  )
}
