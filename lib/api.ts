import type { TokenResponse, User } from "@/lib/types"

const TOKEN_KEY = "dash_access_token"

export function getApiBaseUrl(): string {
  return process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000"
}

export function getToken(): string | null {
  if (typeof window === "undefined") return null
  return sessionStorage.getItem(TOKEN_KEY)
}

export function setToken(token: string): void {
  sessionStorage.setItem(TOKEN_KEY, token)
}

export function clearToken(): void {
  sessionStorage.removeItem(TOKEN_KEY)
}

async function parseError(res: Response): Promise<string> {
  try {
    const data = (await res.json()) as { detail?: string | { msg?: string }[] }
    if (typeof data.detail === "string") return data.detail
    if (Array.isArray(data.detail) && data.detail[0]?.msg) return data.detail[0].msg
  } catch {
    /* ignore */
  }
  return res.statusText || "Request failed"
}

export async function login(email: string, password: string): Promise<TokenResponse> {
  const body = new URLSearchParams()
  body.set("username", email)
  body.set("password", password)

  const res = await fetch(`${getApiBaseUrl()}/api/v1/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
  })
  if (!res.ok) throw new Error(await parseError(res))
  return res.json() as Promise<TokenResponse>
}

export async function fetchMe(token?: string): Promise<User> {
  const access = token ?? getToken()
  if (!access) throw new Error("Not authenticated")

  const res = await fetch(`${getApiBaseUrl()}/api/v1/users/me`, {
    headers: { Authorization: `Bearer ${access}` },
  })
  if (!res.ok) throw new Error(await parseError(res))
  return res.json() as Promise<User>
}
