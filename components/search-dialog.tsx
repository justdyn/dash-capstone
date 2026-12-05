"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { SearchIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command"
import { useSession } from "@/hooks/use-session"
import { visibleNav } from "@/lib/main-nav"

export function SearchDialog() {
  const [open, setOpen] = React.useState(false)
  const router = useRouter()
  const { user } = useSession()
  const items = visibleNav(user?.role === "admin")

  React.useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (!event.key || !["j", "k"].includes(event.key.toLowerCase())) return
      if (!event.metaKey && !event.ctrlKey) return
      event.preventDefault()
      setOpen(true)
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [])

  return (
    <>
      <Button
        variant="outline"
        size="sm"
        className="text-muted-foreground"
        aria-label="Cari"
        aria-keyshortcuts="Meta+J Control+J"
        onClick={() => setOpen(true)}
      >
        <SearchIcon data-icon="inline-start" />
        <span className="hidden sm:inline">Cari</span>
        <kbd className="hidden rounded border bg-muted px-1 text-xs sm:inline">⌘J</kbd>
      </Button>
      <CommandDialog
        open={open}
        onOpenChange={setOpen}
        title="Cari menu"
        description="Pindah ke halaman dasbor"
      >
        <Command>
          <CommandInput placeholder="Cari menu…" />
          <CommandList>
            <CommandEmpty>Tidak ada hasil.</CommandEmpty>
            <CommandGroup heading="Menu">
              {items.map((item) => (
                <CommandItem
                  key={item.url}
                  value={item.title}
                  onSelect={() => {
                    setOpen(false)
                    router.push(item.url)
                  }}
                >
                  {item.title}
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </CommandDialog>
    </>
  )
}
