"use client"

import { useLayoutEffect, useMemo, useRef } from "react"

export function createDebouncedCallback<Args extends unknown[]>(
  callback: (...args: Args) => void,
  delay: number,
) {
  let timer: ReturnType<typeof setTimeout> | undefined
  let pending: Args | undefined

  function cancel() {
    clearTimeout(timer)
    pending = undefined
  }

  function flush() {
    const args = pending
    cancel()
    if (args) callback(...args)
  }

  return Object.assign((...args: Args) => {
    cancel()
    pending = args
    timer = setTimeout(flush, delay)
  }, { cancel, flush })
}

export function useDebouncedCallback<Args extends unknown[]>(
  callback: (...args: Args) => void,
  delay: number,
) {
  const latest = useRef(callback)
  const debounced = useMemo(() => {
    const schedule = createDebouncedCallback((run: () => void) => run(), delay)
    const invoke = (...args: Args) => schedule(() => latest.current(...args))
    invoke.flush = schedule.flush
    invoke.cancel = schedule.cancel
    return invoke
  }, [delay])
  useLayoutEffect(() => { latest.current = callback }, [callback])
  useLayoutEffect(() => debounced.cancel, [debounced])
  return debounced
}
