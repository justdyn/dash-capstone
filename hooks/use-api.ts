"use client"

import { useCallback, useEffect, useState } from "react"

import { apiGet } from "@/lib/api"

type Slot<T> = { path: string; data: T | null; error: string | null; loading: boolean }

export function useApi<T>(path: string | null) {
  const [tick, setTick] = useState(0)
  const [slot, setSlot] = useState<Slot<T>>({
    path: "",
    data: null,
    error: null,
    loading: path != null,
  })
  const retry = useCallback(() => setTick((value) => value + 1), [])

  useEffect(() => {
    if (!path) return
    const ac = new AbortController()
    setTimeout(() => setSlot({ path, data: null, error: null, loading: true }), 0)
    apiGet<T>(path, ac.signal)
      .then((body) => {
        if (!ac.signal.aborted) setSlot({ path, data: body, error: null, loading: false })
      })
      .catch((err: unknown) => {
        if (ac.signal.aborted) return
        setSlot({
          path,
          data: null,
          error: err instanceof Error ? err.message : "Request failed",
          loading: false,
        })
      })
    return () => ac.abort()
  }, [path, tick])

  if (!path) return { data: null, error: null, loading: false, retry }
  if (slot.path !== path) return { data: null, error: null, loading: true, retry }
  return { data: slot.data, error: slot.error, loading: slot.loading, retry }
}
