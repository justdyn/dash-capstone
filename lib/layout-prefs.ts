export const LAYOUT_PREFS_COOKIE = "dash_layout_prefs"

export const SIDEBAR_VARIANTS = ["sidebar", "inset", "floating"] as const
export const SIDEBAR_COLLAPSIBLES = ["icon", "offcanvas"] as const
export const CONTENT_LAYOUTS = ["centered", "full-width"] as const
export const NAVBAR_STYLES = ["sticky", "scroll"] as const

export type SidebarVariant = (typeof SIDEBAR_VARIANTS)[number]
export type SidebarCollapsible = (typeof SIDEBAR_COLLAPSIBLES)[number]
export type ContentLayout = (typeof CONTENT_LAYOUTS)[number]
export type NavbarStyle = (typeof NAVBAR_STYLES)[number]

export type LayoutPrefs = {
  sidebar_variant: SidebarVariant
  sidebar_collapsible: SidebarCollapsible
  content_layout: ContentLayout
  navbar_style: NavbarStyle
}

export const LAYOUT_PREF_DEFAULTS: LayoutPrefs = {
  sidebar_variant: "sidebar",
  sidebar_collapsible: "icon",
  content_layout: "centered",
  navbar_style: "sticky",
}

const FIELDS = {
  sidebar_variant: SIDEBAR_VARIANTS,
  sidebar_collapsible: SIDEBAR_COLLAPSIBLES,
  content_layout: CONTENT_LAYOUTS,
  navbar_style: NAVBAR_STYLES,
} as const

function pick<K extends keyof LayoutPrefs>(
  key: K,
  value: unknown
): LayoutPrefs[K] {
  const allowed = FIELDS[key] as readonly string[]
  if (typeof value === "string" && allowed.includes(value)) {
    return value as LayoutPrefs[K]
  }
  return LAYOUT_PREF_DEFAULTS[key]
}

export function parseLayoutPrefs(raw: string | null | undefined): LayoutPrefs {
  if (!raw) return { ...LAYOUT_PREF_DEFAULTS }
  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    return { ...LAYOUT_PREF_DEFAULTS }
  }
  if (!parsed || typeof parsed !== "object") return { ...LAYOUT_PREF_DEFAULTS }
  const record = parsed as Record<string, unknown>
  return {
    sidebar_variant: pick("sidebar_variant", record.sidebar_variant),
    sidebar_collapsible: pick("sidebar_collapsible", record.sidebar_collapsible),
    content_layout: pick("content_layout", record.content_layout),
    navbar_style: pick("navbar_style", record.navbar_style),
  }
}

export function serializeLayoutPrefs(prefs: LayoutPrefs): string {
  return JSON.stringify(prefs)
}

export function layoutPrefsFromCookieString(
  cookie: string | null | undefined
): LayoutPrefs {
  if (!cookie) return { ...LAYOUT_PREF_DEFAULTS }
  const parts = cookie.split(";").map((part) => part.trim())
  const match = parts.find((part) => part.startsWith(`${LAYOUT_PREFS_COOKIE}=`))
  if (!match) return { ...LAYOUT_PREF_DEFAULTS }
  const raw = match.slice(LAYOUT_PREFS_COOKIE.length + 1)
  try {
    return parseLayoutPrefs(decodeURIComponent(raw))
  } catch {
    return { ...LAYOUT_PREF_DEFAULTS }
  }
}

export function writeLayoutPrefsCookie(prefs: LayoutPrefs) {
  if (typeof document === "undefined") return
  const value = encodeURIComponent(serializeLayoutPrefs(prefs))
  document.cookie = `${LAYOUT_PREFS_COOKIE}=${value}; Path=/; Max-Age=31536000; SameSite=Lax`
  window.dispatchEvent(new Event("dash-layout-prefs"))
}

export function readLayoutPrefsCookie(): LayoutPrefs {
  if (typeof document === "undefined") return { ...LAYOUT_PREF_DEFAULTS }
  return layoutPrefsFromCookieString(document.cookie)
}
