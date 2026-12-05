"use client"

import { useCallback, useEffect, useState } from "react"

import { apiGet } from "@/lib/api"

type Slot<T> = { path: string; revision: number; tick: number; data: T | null; error: string | null }

export function useApi<T>(path: string | null, revision = 0) {
  const [tick, setTick] = useState(0)
  const [slot, setSlot] = useState<Slot<T> | null>(null)
  const retry = useCallback(() => setTick((value) => value + 1), [])

  useEffect(() => {
    if (!path) return
    const request = new AbortController()
    apiGet<T>(path, request.signal)
      .then((data) => {
        if (!request.signal.aborted) setSlot({ path, revision, tick, data, error: null })
      })
      .catch((error: unknown) => {
        if (request.signal.aborted) return
        setSlot({
          path, revision, tick, data: null,
          error: error instanceof Error ? error.message : "Request failed",
        })
      })
    return () => request.abort()
  }, [path, revision, tick])

  if (!path) return { data: null, error: null, loading: false, retry }
  if (slot?.path !== path || slot.revision !== revision || slot.tick !== tick) {
    return { data: null, error: null, loading: true, retry }
  }
  return { data: slot.data, error: slot.error, loading: false, retry }
}
