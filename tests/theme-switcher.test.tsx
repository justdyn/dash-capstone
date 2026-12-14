import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, beforeEach, expect, test, vi } from "vitest"

import { ThemeProvider } from "@/components/theme-provider"
import { ThemeSwitcher } from "@/components/theme-switcher"

beforeEach(() => {
  vi.stubGlobal("matchMedia", () => ({
    matches: true,
    addListener: vi.fn(),
    removeListener: vi.fn(),
  }))
})

afterEach(() => {
  cleanup()
  localStorage.removeItem("theme")
  document.documentElement.classList.remove("dark", "light")
  document.documentElement.style.colorScheme = ""
  vi.unstubAllGlobals()
})

test("selects an explicit theme and restores the system preference across mounts", async () => {
  const view = render(
    <ThemeProvider>
      <ThemeSwitcher />
    </ThemeProvider>
  )
  const trigger = screen.getByRole("button", { name: "Ganti tema" })
  fireEvent.keyDown(trigger, { key: "Enter" })

  expect(
    (await screen.findByRole("menuitemradio", { name: "Sistem" })).getAttribute(
      "aria-checked"
    )
  ).toBe("true")
  expect(document.documentElement.classList.contains("dark")).toBe(true)
  fireEvent.click(screen.getByRole("menuitemradio", { name: "Terang" }))
  expect(document.documentElement.classList.contains("light")).toBe(true)
  expect(localStorage.getItem("theme")).toBe("light")

  view.unmount()
  render(
    <ThemeProvider>
      <ThemeSwitcher />
    </ThemeProvider>
  )
  fireEvent.keyDown(screen.getByRole("button", { name: "Ganti tema" }), {
    key: "Enter",
  })
  expect(
    (await screen.findByRole("menuitemradio", { name: "Terang" })).getAttribute(
      "aria-checked"
    )
  ).toBe("true")
  expect(
    screen
      .getByRole("menuitemradio", { name: "Gelap" })
      .getAttribute("aria-checked")
  ).toBe("false")
  fireEvent.click(screen.getByRole("menuitemradio", { name: "Sistem" }))
  expect(localStorage.getItem("theme")).toBe("system")
  expect(document.documentElement.classList.contains("dark")).toBe(true)
})

test("the d shortcut applies only at the theme control", () => {
  render(
    <ThemeProvider>
      <input aria-label="Cari" />
      <ThemeSwitcher />
    </ThemeProvider>
  )
  fireEvent.keyDown(document.body, { key: "d" })
  expect(localStorage.getItem("theme")).toBeNull()
  fireEvent.keyDown(screen.getByRole("textbox", { name: "Cari" }), { key: "d" })
  expect(localStorage.getItem("theme")).toBeNull()

  const trigger = screen.getByRole("button", { name: "Ganti tema" })
  trigger.focus()
  fireEvent.keyDown(trigger, { key: "d" })
  expect(localStorage.getItem("theme")).toBe("light")
})
