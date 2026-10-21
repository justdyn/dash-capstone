"use client"

import type { ReactNode } from "react"
import { SettingsIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import {
  Popover,
  PopoverContent,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} from "@/components/ui/popover"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { useLayoutPrefs } from "@/hooks/use-layout-prefs"
import {
  CONTENT_LAYOUTS,
  LAYOUT_PREF_DEFAULTS,
  NAVBAR_STYLES,
  SIDEBAR_COLLAPSIBLES,
  SIDEBAR_VARIANTS,
  writeLayoutPrefsCookie,
  type LayoutPrefs,
} from "@/lib/layout-prefs"

const LABELS = {
  sidebar_variant: { sidebar: "Bilah", inset: "Inset", floating: "Mengambang" },
  sidebar_collapsible: { icon: "Ikon", offcanvas: "Sembunyi" },
  content_layout: { centered: "Tengah", "full-width": "Penuh" },
  navbar_style: { sticky: "Lengket", scroll: "Gulir" },
} as const

export function LayoutControls() {
  const prefs = useLayoutPrefs()

  function setPref<K extends keyof LayoutPrefs>(key: K, value: string) {
    if (!value) return
    writeLayoutPrefsCookie({ ...prefs, [key]: value })
  }

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button size="icon" variant="ghost" aria-label="Tata letak">
          <SettingsIcon />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80">
        <PopoverHeader>
          <PopoverTitle>Tata letak</PopoverTitle>
        </PopoverHeader>
        <div className="flex flex-col gap-3">
          <PrefRow label="Varian sidebar">
            <ToggleGroup
              type="single"
              size="sm"
              variant="outline"
              value={prefs.sidebar_variant}
              onValueChange={(value) => setPref("sidebar_variant", value)}
            >
              {SIDEBAR_VARIANTS.map((value) => (
                <ToggleGroupItem key={value} value={value}>
                  {LABELS.sidebar_variant[value]}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          </PrefRow>
          <PrefRow label="Lipat sidebar">
            <ToggleGroup
              type="single"
              size="sm"
              variant="outline"
              value={prefs.sidebar_collapsible}
              onValueChange={(value) => setPref("sidebar_collapsible", value)}
            >
              {SIDEBAR_COLLAPSIBLES.map((value) => (
                <ToggleGroupItem key={value} value={value}>
                  {LABELS.sidebar_collapsible[value]}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          </PrefRow>
          <PrefRow label="Lebar konten">
            <ToggleGroup
              type="single"
              size="sm"
              variant="outline"
              value={prefs.content_layout}
              onValueChange={(value) => setPref("content_layout", value)}
            >
              {CONTENT_LAYOUTS.map((value) => (
                <ToggleGroupItem key={value} value={value}>
                  {LABELS.content_layout[value]}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          </PrefRow>
          <PrefRow label="Navbar">
            <ToggleGroup
              type="single"
              size="sm"
              variant="outline"
              value={prefs.navbar_style}
              onValueChange={(value) => setPref("navbar_style", value)}
            >
              {NAVBAR_STYLES.map((value) => (
                <ToggleGroupItem key={value} value={value}>
                  {LABELS.navbar_style[value]}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          </PrefRow>
          <Button
            variant="outline"
            size="sm"
            onClick={() => writeLayoutPrefsCookie(LAYOUT_PREF_DEFAULTS)}
          >
            Atur ulang
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  )
}

function PrefRow({
  label,
  children,
}: {
  label: string
  children: ReactNode
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label>{label}</Label>
      {children}
    </div>
  )
}
