"use client"

import { useEffect, useEffectEvent, useId, useLayoutEffect, useRef, useState } from "react"
import { Popover as PopoverPrimitive } from "radix-ui"
import { SlidersHorizontal, X } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Empty, EmptyContent, EmptyHeader, EmptyTitle } from "@/components/ui/empty"
import { FieldGroup } from "@/components/ui/field"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Separator } from "@/components/ui/separator"
import { useDebouncedCallback } from "@/hooks/use-debounced-callback"
import { FilterSection } from "./filter-section"
import { SearchField } from "./search-field"
import { activeFilters, filterChanged, filterDefaults, filterValues, normalizeSearch, withFilter, type FilterValue, type FilterValues, type SearchFilter } from "@/lib/filter-values"

export type ResultCount = { shown: number; total?: number; noun: string }

type Props = {
  search: { value: string; onChange: (value: string) => void; placeholder: string; ariaLabel: string }
  filters: SearchFilter[]
  onFiltersChange: (values: FilterValues) => void
  onResetAll: () => void
  resultCount?: ResultCount
  pending?: boolean
}

const number = new Intl.NumberFormat("id-ID")

function useDraft<T>(source: T, key: (value: T) => string) {
  const committed = key(source)
  const [draft, setDraft] = useState({ committed, value: source, submitted: [] as string[], externalRevision: 0 })
  if (draft.committed !== committed) {
    const acknowledged = draft.submitted.lastIndexOf(committed)
    setDraft({
      committed,
      externalRevision: draft.externalRevision + Number(acknowledged < 0),
      value: acknowledged >= 0 ? draft.value : source,
      submitted: acknowledged >= 0 ? draft.submitted.slice(acknowledged + 1) : [],
    })
  }
  return {
    value: draft.value,
    externalRevision: draft.externalRevision,
    submitted: draft.submitted.at(-1) ?? committed,
    edit: (value: T) => setDraft((current) => ({ ...current, value })),
    submit: (value: T) => setDraft((current) => ({ ...current, submitted: [...current.submitted, key(value)] })),
    restore: () => setDraft((current) => ({ committed, value: source, submitted: [], externalRevision: current.externalRevision + 1 })),
  }
}

export function SearchFilterBar({ search, filters, onFiltersChange, onResetAll, resultCount, pending }: Props) {
  const input = useRef<HTMLInputElement>(null)
  const [open, setOpen] = useState(false)
  const title = useId()
  const committedSearch = normalizeSearch(search.value)
  const committedFilters = filterValues(filters)
  const searchDraft = useDraft(committedSearch, String)
  const filterDraft = useDraft(committedFilters, JSON.stringify)
  const chips = activeFilters(filters, committedFilters)
  const count = chips.length
  const chipCount = count + Number(Boolean(committedSearch))
  const changingSearch = normalizeSearch(searchDraft.value) !== committedSearch
  const normalizeFilters = (values: FilterValues): FilterValues => Object.fromEntries(filters.map((filter) => [
    filter.id, filter.type === "text" ? normalizeSearch(String(values[filter.id])) : values[filter.id],
  ]))
  const normalizedDraft = normalizeFilters(filterDraft.value)
  const changingFilters = JSON.stringify(normalizedDraft) !== JSON.stringify(committedFilters)
  const canReset = Boolean(normalizeSearch(searchDraft.value) || committedSearch) || filters.some(
    (filter) => filterChanged(normalizedDraft[filter.id], filter.defaultValue) || filterChanged(committedFilters[filter.id], filter.defaultValue),
  )

  function commitSearch(value: string) {
    const next = normalizeSearch(value)
    if (next === searchDraft.submitted) return
    searchDraft.submit(next)
    search.onChange(next)
  }

  function commitFilters(values: FilterValues) {
    const next = normalizeFilters(values)
    if (JSON.stringify(next) === filterDraft.submitted) return
    filterDraft.submit(next)
    onFiltersChange(next)
  }

  const debounceSearch = useDebouncedCallback(commitSearch, 300)
  const debounceFilters = useDebouncedCallback(commitFilters, 200)
  const searchRevision = searchDraft.externalRevision
  const filterRevision = filterDraft.externalRevision
  useLayoutEffect(() => debounceSearch.cancel(), [debounceSearch, searchRevision])
  useLayoutEffect(() => debounceFilters.cancel(), [debounceFilters, filterRevision])

  function flush() {
    debounceSearch.flush()
    debounceFilters.flush()
  }

  function clearSearch() {
    debounceSearch.cancel()
    searchDraft.edit("")
    commitSearch("")
    input.current?.focus()
  }

  function changeFilter(filter: SearchFilter, value: FilterValue, immediate = false) {
    const next = withFilter(filterDraft.value, filter, value)
    filterDraft.edit(next)
    if (immediate) {
      debounceFilters.cancel()
      commitFilters(next)
      input.current?.focus()
    } else {
      debounceFilters(next)
    }
  }

  function resetAll() {
    debounceSearch.cancel()
    debounceFilters.cancel()
    const defaults = filterDefaults(filters)
    searchDraft.edit("")
    searchDraft.submit("")
    filterDraft.edit(defaults)
    filterDraft.submit(defaults)
    onResetAll()
    if (!open) input.current?.focus()
  }

  useEffect(() => {
    function focusSearch(event: KeyboardEvent) {
      if (event.key !== "/" || event.defaultPrevented || event.repeat || event.ctrlKey || event.metaKey || event.altKey || event.isComposing || open) return
      const target = event.target
      if (target instanceof HTMLElement && (target.isContentEditable || target.closest("input, textarea, select, [role=dialog]"))) return
      if (document.querySelector('[data-slot="dialog-content"], [data-slot="sheet-content"]')) return
      event.preventDefault()
      input.current?.focus()
    }
    window.addEventListener("keydown", focusSearch)
    return () => window.removeEventListener("keydown", focusSearch)
  }, [open])

  const cancelOnHistory = useEffectEvent(() => {
    debounceSearch.cancel()
    debounceFilters.cancel()
    searchDraft.restore()
    filterDraft.restore()
    setOpen(false)
  })
  useEffect(() => {
    const handleHistory = () => cancelOnHistory()
    window.addEventListener("popstate", handleHistory)
    return () => window.removeEventListener("popstate", handleHistory)
  }, [])

  const busy = pending || changingSearch || changingFilters
  const result = resultCount && (resultCount.total === undefined
    ? `${number.format(resultCount.shown)} ${resultCount.noun} ditemukan`
    : `Menampilkan ${number.format(resultCount.shown)} dari ${number.format(resultCount.total)} ${resultCount.noun}`)

  return (
    <div className="flex min-w-0 w-full flex-col gap-2">
      <div className="flex items-center gap-2">
        <SearchField
          input={input}
          value={searchDraft.value}
          placeholder={search.placeholder}
          ariaLabel={search.ariaLabel}
          pending={Boolean(busy)}
          onChange={(value) => {
            searchDraft.edit(value)
            debounceSearch(value)
          }}
          onClear={clearSearch}
          onFlush={flush}
        />
        <Popover open={open} onOpenChange={(next) => {
          if (!next) flush()
          setOpen(next)
        }}>
          <PopoverTrigger asChild>
            <Button type="button" variant="outline" size="lg" className="px-2.5 sm:px-3 motion-reduce:transition-none"
              aria-label={count ? `Filter (${count} aktif)` : "Filter"}>
              <SlidersHorizontal data-icon="inline-start" />
              <span className="hidden sm:inline">Filter</span>
              {count > 0 && <Badge variant="secondary" className="px-1.5 tabular-nums" aria-hidden="true">{count}</Badge>}
            </Button>
          </PopoverTrigger>
          <PopoverContent side="bottom" align="end" collisionPadding={16} aria-labelledby={title}
            className="w-[min(22rem,calc(100vw-2rem))] max-h-(--radix-popover-content-available-height) animate-none! p-3">
            <div className="flex shrink-0 items-center justify-between gap-2">
              <h2 id={title} className="font-medium">Filter</h2>
              <Button type="button" size="sm" variant="ghost" disabled={!canReset} onClick={resetAll}>Hapus semua</Button>
            </div>
            <Separator />
            <FieldGroup className="min-h-0 max-h-[70vh] gap-3 overflow-y-auto overscroll-contain p-1">
              {filters.filter((filter) => filter.when?.(filterDraft.value) !== false).map((filter) => (
                <FilterSection key={filter.id} filter={filter} value={filterDraft.value[filter.id]} onChange={(value) => changeFilter(filter, value)} />
              ))}
            </FieldGroup>
            <Separator />
            <div className="flex shrink-0 items-center justify-between gap-2">
              <span className="text-xs text-muted-foreground">{busy ? "Memuat hasil…" : result}</span>
              <PopoverPrimitive.Close asChild>
                <Button type="button" size="sm" variant="outline">Selesai</Button>
              </PopoverPrimitive.Close>
            </div>
          </PopoverContent>
        </Popover>
      </div>

      {chipCount > 0 && (
        <div className="flex flex-wrap items-center gap-1.5" aria-label="Pencarian dan filter aktif" role="group">
          {committedSearch && <AppliedChip label={`Pencarian: “${committedSearch}”`} removeLabel="Hapus pencarian" onRemove={clearSearch} />}
          {chips.map(({ filter, label }) => (
            <AppliedChip key={filter.id} label={label} removeLabel={`Hapus filter ${label}`} onRemove={() => changeFilter(filter, filter.defaultValue, true)} />
          ))}
          {chipCount >= 2 && <Button type="button" variant="ghost" size="xs" onClick={resetAll}>Hapus semua</Button>}
        </div>
      )}
      <p className="text-xs text-muted-foreground empty:sr-only" aria-live="polite" aria-atomic="true">{busy ? "" : result}</p>
      {!busy && chipCount > 0 && resultCount?.shown === 0 && (
        <Empty className="border p-4 md:p-4">
          <EmptyHeader><EmptyTitle>Tidak ada hasil untuk filter ini.</EmptyTitle></EmptyHeader>
          <EmptyContent><Button type="button" variant="outline" size="sm" onClick={resetAll}>Hapus semua filter</Button></EmptyContent>
        </Empty>
      )}
    </div>
  )
}

function AppliedChip({ label, removeLabel, onRemove }: { label: string; removeLabel: string; onRemove: () => void }) {
  return (
    <Badge asChild variant="secondary" className="h-auto min-h-6 max-w-full whitespace-normal motion-reduce:transition-none">
      <button type="button" aria-label={removeLabel} onClick={onRemove}>
        <span className="min-w-0 wrap-anywhere">{label}</span><X data-icon="inline-end" className="shrink-0" />
      </button>
    </Badge>
  )
}
