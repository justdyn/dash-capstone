"use client"

import * as React from "react"
import {
  LAYOUT_PREF_DEFAULTS,
  parseLayoutPrefs,
  readLayoutPrefsCookie,
  serializeLayoutPrefs,
  type LayoutPrefs,
} from "@/lib/layout-prefs"

const SERVER_SNAPSHOT = serializeLayoutPrefs(LAYOUT_PREF_DEFAULTS)

function subscribe(onStoreChange: () => void) {
  window.addEventListener("dash-layout-prefs", onStoreChange)
  return () => window.removeEventListener("dash-layout-prefs", onStoreChange)
}

function getSnapshot() {
  return serializeLayoutPrefs(readLayoutPrefsCookie())
}

export function useLayoutPrefs(): LayoutPrefs {
  const raw = React.useSyncExternalStore(subscribe, getSnapshot, () => SERVER_SNAPSHOT)
  return React.useMemo(() => parseLayoutPrefs(raw), [raw])
}
