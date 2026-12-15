import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react"
import { afterEach, expect, test, vi } from "vitest"

import { AppShell } from "@/components/app-shell"
import { SessionProvider, useSession } from "@/hooks/use-session"

const mocks = vi.hoisted(() => ({ replace: vi.fn() }))
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: mocks.replace, push: vi.fn(), back: vi.fn() }),
  usePathname: () => "/",
  useSearchParams: () => new URLSearchParams(),
}))

afterEach(() => {
  cleanup()
  sessionStorage.clear()
  vi.unstubAllGlobals()
  mocks.replace.mockReset()
})

function SessionActions() {
  const { signIn, signOut } = useSession()
  return (
    <>
      <button onClick={() => void signIn("admin@example.com", "secret")}>Masuk</button>
      <button onClick={signOut}>Keluar</button>
    </>
  )
}

test("login stores the bearer token and logout removes it", async () => {
  vi.stubGlobal("fetch", vi.fn(async (input: RequestInfo | URL) => {
    const url = String(input)
    if (url.endsWith("/auth/login")) return Response.json({ access_token: "session-token", token_type: "bearer" })
    if (url.endsWith("/users/me")) return Response.json({ id: "1", email: "admin@example.com", role: "admin", is_active: true })
    throw new Error(`Unexpected request: ${url}`)
  }))
  render(<SessionProvider><SessionActions /></SessionProvider>)

  fireEvent.click(screen.getByText("Masuk"))
  await waitFor(() => expect(sessionStorage.getItem("dash_access_token")).toBe("session-token"))
  expect(mocks.replace).toHaveBeenCalledWith("/")

  fireEvent.click(screen.getByText("Keluar"))
  expect(sessionStorage.getItem("dash_access_token")).toBeNull()
  expect(mocks.replace).toHaveBeenLastCalledWith("/login")
})

test("protected app shell redirects unauthenticated users to login", async () => {
  render(<SessionProvider><AppShell defaultOpen={false}>Private</AppShell></SessionProvider>)
  await waitFor(() => expect(mocks.replace).toHaveBeenCalledWith("/login"))
})
