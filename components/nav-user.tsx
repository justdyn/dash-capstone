"use client"

import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import {
  Avatar,
  AvatarFallback,
} from "@/components/ui/avatar"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar"
import { useSession } from "@/hooks/use-session"
import { ChevronsUpDownIcon, LogOutIcon } from "lucide-react"

function initials(name: string, email: string): string {
  const base = name.trim() || email
  const parts = base.split(/[\s@]+/).filter(Boolean)
  return (parts[0]?.[0] ?? "?").toUpperCase() + (parts[1]?.[0] ?? "").toUpperCase()
}

export function NavUser({ header = false }: { header?: boolean }) {
  const { isMobile } = useSidebar()
  const { user, signOut } = useSession()
  const router = useRouter()

  if (!user) return null

  const name = user.full_name?.trim() || user.email
  const fallback = initials(user.full_name ?? "", user.email)

  const menu = (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            {header ? (
              <Button variant="ghost" size="icon-sm" aria-label="Menu akun">
                <Avatar className="size-7"><AvatarFallback>{fallback}</AvatarFallback></Avatar>
              </Button>
            ) : <SidebarMenuButton
              size="lg"
              aria-label="Menu akun"
              className="data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground"
            >
              <Avatar className="size-8 rounded-lg">
                <AvatarFallback className="rounded-lg">{fallback}</AvatarFallback>
              </Avatar>
              <div className="grid flex-1 text-left text-sm leading-tight">
                <span className="truncate font-medium">{name}</span>
                <span className="truncate text-xs">{user.email}</span>
              </div>
              <ChevronsUpDownIcon className="ml-auto size-4" />
            </SidebarMenuButton>}
          </DropdownMenuTrigger>
          <DropdownMenuContent
            className="w-(--radix-dropdown-menu-trigger-width) min-w-56 rounded-lg"
            side={header ? "bottom" : isMobile ? "top" : "right"}
            align="end"
            sideOffset={4}
          >
            <DropdownMenuLabel className="p-0 font-normal">
              <div className="flex items-center gap-2 px-1 py-1.5 text-left text-sm">
                <Avatar className="size-8 rounded-lg">
                  <AvatarFallback className="rounded-lg">{fallback}</AvatarFallback>
                </Avatar>
                <div className="grid flex-1 text-left text-sm leading-tight">
                  <span className="truncate font-medium">{name}</span>
                  <span className="truncate text-xs">{user.email}</span>
                </div>
              </div>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onSelect={() => {
                signOut()
                router.replace("/login")
              }}
            >
              <LogOutIcon />
              Keluar
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
  )
  return header ? menu : <SidebarMenu><SidebarMenuItem>{menu}</SidebarMenuItem></SidebarMenu>
}
