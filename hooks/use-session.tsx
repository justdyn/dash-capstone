"use client"

import * as React from "react"
import { useRouter } from "next/navigation"

import { clearToken, fetchMe, getToken, login, setToken } from "@/lib/api"
import type { User } from "@/lib/types"

type SessionContextValue = {
  user: User | null
  loading: boolean
  refresh: () => Promise<void>
  signIn: (email: string, password: string) => Promise<void>
  signOut: () => void
}

const SessionContext = React.createContext<SessionContextValue | null>(null)

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = React.useState<User | null>(null)
  const [loading, setLoading] = React.useState(true)
  const router = useRouter()

  const refresh = React.useCallback(async () => {
    const token = getToken()
    if (!token) {
      setUser(null)
      setLoading(false)
      return
    }
    try {
      const me = await fetchMe(token)
      setUser(me)
    } catch {
      clearToken()
      setUser(null)
    } finally {
      setLoading(false)
    }
  }, [])

  React.useEffect(() => {
    let cancelled = false
    void (async () => {
      const token = getToken()
      if (!token) {
        await Promise.resolve()
        if (cancelled) return
        setUser(null)
        setLoading(false)
        return
      }
      try {
        const me = await fetchMe(token)
        if (!cancelled) setUser(me)
      } catch {
        clearToken()
        if (!cancelled) setUser(null)
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [])

  const signIn = React.useCallback(
    async (email: string, password: string) => {
      const token = await login(email, password)
      setToken(token.access_token)
      const me = await fetchMe(token.access_token)
      setUser(me)
      router.replace("/")
    },
    [router]
  )

  const signOut = React.useCallback(() => {
    clearToken()
    setUser(null)
    router.replace("/login")
  }, [router])

  const value = React.useMemo(
    () => ({ user, loading, refresh, signIn, signOut }),
    [user, loading, refresh, signIn, signOut]
  )

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>
}

export function useSession(): SessionContextValue {
  const ctx = React.useContext(SessionContext)
  if (!ctx) throw new Error("useSession must be used within SessionProvider")
  return ctx
}
