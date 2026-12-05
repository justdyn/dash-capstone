"use client"

import { useCallback, useLayoutEffect } from "react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"

import { parseFilters, updateDashboardParams, type DashFilters } from "@/lib/dashboard-format"

type QueryKey = keyof DashFilters | "tab" | "scope" | "cpl"

// Next replaces the address after navigation commits. Merge writes made while it is pending.
const pendingQueries = new WeakMap<ReturnType<typeof useRouter>, { pathname: string; seen: Set<string>; query: string }>()

export function useFilters() {
  const params = useSearchParams()
  const router = useRouter()
  const pathname = usePathname()
  const filters = parseFilters(params)
  const tab = params.get("tab")

  useLayoutEffect(() => {
    const clearPending = () => pendingQueries.delete(router)
    const pending = pendingQueries.get(router)
    if (pending?.query === params.toString()) clearPending()
    window.addEventListener("popstate", clearPending)
    return () => window.removeEventListener("popstate", clearPending)
  }, [params, router])

  const setFilters = useCallback(
    (updates: Record<string, string | undefined>) => {
      if (window.location.pathname !== pathname) return
      const liveQuery = new URLSearchParams(window.location.search).toString()
      const pending = pendingQueries.get(router)
      const inFlight = pending?.pathname === pathname && pending.query !== liveQuery && pending.seen.has(liveQuery) ? pending : null
      const base = inFlight?.query ?? liveQuery
      const nextParams = new URLSearchParams(base)
      if (!("tab" in updates) && nextParams.get("tab") !== tab) return
      const query = updateDashboardParams(nextParams, updates).toString()
      if (query === base) return
      const seen = inFlight?.seen ?? new Set<string>()
      seen.add(liveQuery)
      seen.add(base)
      pendingQueries.set(router, { pathname, seen, query })
      router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false })
    },
    [pathname, router, tab]
  )

  const setFilter = useCallback(
    (key: QueryKey, value: string) => setFilters({ [key]: value }),
    [setFilters]
  )

  return { filters, params, setFilter, setFilters }
}
