"use client"

import { Search, X } from "lucide-react"
import type { RefObject } from "react"

import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from "@/components/ui/input-group"
import { Spinner } from "@/components/ui/spinner"

export function SearchField({ input, value, placeholder, ariaLabel, pending, onChange, onClear, onFlush }: {
  input: RefObject<HTMLInputElement | null>
  value: string
  placeholder: string
  ariaLabel: string
  pending: boolean
  onChange: (value: string) => void
  onClear: () => void
  onFlush: () => void
}) {
  return (
    <InputGroup className="h-9 min-w-0 flex-1 rounded-2xl sm:w-64 sm:flex-none">
      <InputGroupAddon><Search aria-hidden="true" /></InputGroupAddon>
      <InputGroupInput
        ref={input}
        role="searchbox"
        aria-label={ariaLabel}
        aria-keyshortcuts="/"
        autoComplete="off"
        className="h-full text-base md:text-sm"
        placeholder={placeholder}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={(event) => {
          if (event.nativeEvent.isComposing) return
          if (event.key === "Enter") {
            event.preventDefault()
            onFlush()
          } else if (event.key === "Escape") {
            event.preventDefault()
            if (value) onClear()
            else event.currentTarget.blur()
          }
        }}
      />
      <InputGroupAddon align="inline-end">
        {pending && <Spinner aria-label="Memuat hasil" className="motion-reduce:animate-none" />}
        {value ? (
          <InputGroupButton size="icon-xs" aria-label="Hapus pencarian" onClick={onClear}><X /></InputGroupButton>
        ) : !pending && (
          <kbd aria-hidden="true" className="hidden min-w-5 bg-muted px-1 text-center font-mono text-xs md:block">/</kbd>
        )}
      </InputGroupAddon>
    </InputGroup>
  )
}
