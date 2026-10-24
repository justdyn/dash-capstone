export type MainNavItem = {
  title: string
  url: string
  group: string
  adminOnly?: boolean
}

export const mainNav: MainNavItem[] = [
  { title: "Dasbor", url: "/", group: "Dasbor" },
  { title: "Daftar", url: "/students", group: "Mahasiswa" },
  { title: "Impor", url: "/import", group: "Data", adminOnly: true },
  { title: "Ekspor", url: "/export", group: "Data" },
]

export function visibleNav(isAdmin: boolean) {
  return mainNav.filter((item) => !item.adminOnly || isAdmin)
}

export function isNavActive(pathname: string, url: string): boolean {
  if (url === "/") return pathname === "/"
  return pathname === url || pathname.startsWith(url + "/")
}
