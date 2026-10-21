"use client"

import * as React from "react"
import { MonitorIcon, MoonIcon, SunIcon } from "lucide-react"
import { useTheme } from "next-themes"

import { Button } from "@/components/ui/button"

const THEME_CYCLE = ["light", "dark", "system"] as const

type ThemeName = (typeof THEME_CYCLE)[number]

function isThemeName(value: string | undefined): value is ThemeName {
  return THEME_CYCLE.some((item) => item === value)
}

function subscribeMounted() {
  return () => {}
}

export function ThemeSwitcher() {
  const { theme, setTheme } = useTheme()
  const mounted = React.useSyncExternalStore(subscribeMounted, () => true, () => false)

  const current: ThemeName = isThemeName(theme) ? theme : "system"

  function cycle() {
    const index = THEME_CYCLE.indexOf(current)
    setTheme(THEME_CYCLE[(index + 1) % THEME_CYCLE.length])
  }

  const label =
    current === "light" ? "Tema terang" : current === "dark" ? "Tema gelap" : "Tema sistem"

  return (
    <Button
      size="icon"
      variant="ghost"
      onClick={cycle}
      aria-label={`${label}. Klik untuk ganti.`}
      disabled={!mounted}
    >
      {current === "system" ? (
        <MonitorIcon />
      ) : current === "dark" ? (
        <MoonIcon />
      ) : (
        <SunIcon />
      )}
    </Button>
  )
}
