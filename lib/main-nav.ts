export type MainNavItem = { title: string; url: string; adminOnly?: boolean }

export const mainNav: MainNavItem[] = [
  { title: "Dasbor", url: "/" },
  { title: "Impor", url: "/import", adminOnly: true },
  { title: "Pemetaan", url: "/mapping", adminOnly: true },
  { title: "Ekspor", url: "/export" },
]

export function visibleNav(isAdmin: boolean) {
  return mainNav.filter((item) => !item.adminOnly || isAdmin)
}

export function isNavActive(pathname: string, url: string): boolean {
  if (url === "/") return pathname === "/"
  return pathname === url || pathname.startsWith(url + "/")
}
