"use client"

import { useState } from "react"
import { ChevronsUpDown } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"

export type FollowupChoice = {
  value: string
  label: string
  detail?: string
  status?: string
  priority?: boolean
}

export function FollowupCombobox({
  id, label, value, choices, onChange, custom, disabled, error,
}: {
  id: string
  label: string
  value: string
  choices: FollowupChoice[]
  onChange: (value: string) => void
  custom?: boolean
  disabled?: boolean
  error?: string
}) {
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState("")
  const typed = search.trim()
  const selected = choices.find((item) => item.value === value)
  const listId = id + "-choices"

  function choose(next: string) {
    onChange(next)
    setOpen(false)
  }

  function items(rows: FollowupChoice[]) {
    return rows.map((item) => (
      <CommandItem key={item.value} value={item.value} keywords={[item.label, item.detail ?? ""]}
        data-checked={item.value === value} onSelect={() => choose(item.value)}>
        <span className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="wrap-break-word">{item.label}</span>
          <span className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            {item.detail}{item.status && <Badge variant="outline">{item.status}</Badge>}
          </span>
        </span>
      </CommandItem>
    ))
  }

  return (
    <Popover open={open} onOpenChange={(next) => {
      if (next) setSearch("")
      setOpen(next)
    }}>
      <PopoverTrigger asChild>
        <Button id={id} variant="outline" type="button" className="h-auto min-h-9 w-full justify-between whitespace-normal"
          disabled={disabled} role="combobox" aria-expanded={open} aria-controls={open ? listId : undefined}
          aria-labelledby={id + "-label " + id + "-value"} aria-invalid={Boolean(error)}
          aria-describedby={error ? id + "-error" : undefined}>
          <span id={id + "-value"} className="min-w-0 flex-1 text-start wrap-break-word">{selected?.label ?? (value || "Pilih " + label)}</span>
          <ChevronsUpDown data-icon="inline-end" aria-hidden />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-(--radix-popover-trigger-width) max-w-(--radix-popover-content-available-width) p-0 motion-reduce:animate-none">
        <Command>
          <CommandInput aria-label={"Cari " + label} placeholder={custom ? "Cari atau ketik nama" : "Cari " + label} value={search} onValueChange={setSearch} />
          <CommandList id={listId} className="max-h-56 overscroll-contain">
            <CommandEmpty>{custom ? "Ketik nama PIC." : "Pilihan tidak ditemukan."}</CommandEmpty>
            {choices.some((item) => item.priority) && (
              <CommandGroup heading="Perlu tindak lanjut">{items(choices.filter((item) => item.priority))}</CommandGroup>
            )}
            <CommandGroup>{items(choices.filter((item) => !item.priority))}</CommandGroup>
            {custom && typed && !choices.some((item) => item.value.localeCompare(typed, "id", { sensitivity: "base" }) === 0) && (
              <CommandGroup>
                <CommandItem value={typed} onSelect={() => choose(typed)}>Gunakan “{typed}”</CommandItem>
              </CommandGroup>
            )}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )
}
