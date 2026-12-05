"use client"

import { useEffect, useState } from "react"
import { useDebouncedCallback } from "./use-debounced-callback"

export function useDebouncedValue<T>(value: T, delay: number): T {
  const [debounced, setDebounced] = useState(value)
  const update = useDebouncedCallback((next: T) => setDebounced(() => next), delay)
  useEffect(() => {
    update(value)
    return update.cancel
  }, [value, update])
  return debounced
}
