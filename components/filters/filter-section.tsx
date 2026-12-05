"use client"

import { useId } from "react"
import { Check } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command"
import { Field, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { cn } from "@/lib/utils"
import { filterChanged, type FilterValue, type SearchFilter } from "@/lib/filter-values"

const EMPTY_OPTION = "__filter_default__"

export function FilterSection({ filter, value, onChange }: {
  filter: SearchFilter
  value: FilterValue
  onChange: (value: FilterValue) => void
}) {
  const id = useId()
  const label = filter.type === "multi"
    ? <span id={id} className="text-sm font-medium">{filter.label}</span>
    : <FieldLabel htmlFor={id}>{filter.label}</FieldLabel>
  const reset = filterChanged(value, filter.defaultValue) && (
    <Button type="button" size="xs" variant="ghost" aria-label={`Reset ${filter.label}`} onClick={() => onChange(filter.defaultValue)}>
      Reset
    </Button>
  )

  if (filter.type === "switch") {
    return (
      <Field orientation="horizontal" className="min-h-8 items-center gap-2">
        <Checkbox id={id} role="switch" checked={value === true} onCheckedChange={(checked) => onChange(checked === true)} />
        <div className="flex-1">{label}</div>
        {reset}
      </Field>
    )
  }

  return (
    <Field className="min-w-0 gap-1.5">
      <div className="flex min-h-6 items-center justify-between gap-2">{label}{reset}</div>
      {filter.type === "text" && <Input id={id} className="text-base sm:text-sm" value={String(value)} onChange={(event) => onChange(event.target.value)} />}
      {filter.type === "select" && (
        <Select value={value ? String(value) : EMPTY_OPTION} onValueChange={(next) => onChange(next === EMPTY_OPTION ? "" : next)}>
          <SelectTrigger id={id} className="w-full min-w-0"><SelectValue /></SelectTrigger>
          <SelectContent className="motion-reduce:animate-none">
            <SelectGroup>
              {filter.options.map((option) => (
                <SelectItem key={option.value} value={option.value || EMPTY_OPTION}>{option.label}</SelectItem>
              ))}
              {Boolean(value) && !filter.options.some((option) => option.value === value) && (
                <SelectItem value={String(value)}>{String(value)}</SelectItem>
              )}
            </SelectGroup>
          </SelectContent>
        </Select>
      )}
      {filter.type === "multi" && (
        <MultiOptions filter={filter} values={Array.isArray(value) ? value : []} onChange={onChange} />
      )}
    </Field>
  )
}

function MultiOptions({ filter, values, onChange }: {
  filter: Extract<SearchFilter, { type: "multi" }>
  values: string[]
  onChange: (value: string[]) => void
}) {
  const searchable = filter.options.length > 8

  function toggle(value: string) {
    const next = values.includes(value) ? values.filter((item) => item !== value) : [...values, value]
    onChange(next.toSorted())
  }

  if (!searchable) {
    return (
      <div role="group" aria-label={filter.label} className="flex flex-wrap gap-x-3 gap-y-1">
        {filter.options.map((option) => (
          <label key={option.value} className="flex min-h-7 cursor-pointer items-center gap-2 text-sm">
            <Checkbox checked={values.includes(option.value)} onCheckedChange={() => toggle(option.value)} />
            {option.label}
          </label>
        ))}
      </div>
    )
  }

  return (
    <Command label={filter.label} className="rounded-lg! border">
      <CommandInput placeholder={`Cari opsi ${filter.label.toLowerCase()}…`} className="text-base sm:text-sm" />
      <CommandList className="overscroll-contain">
        <CommandEmpty>Opsi tidak ditemukan.</CommandEmpty>
        <CommandGroup>
          {filter.options.map((option) => {
            const checked = values.includes(option.value)
            return (
              <CommandItem key={option.value} value={option.label} onSelect={() => toggle(option.value)}>
                <span aria-hidden="true" className={cn("flex size-4 items-center justify-center rounded-sm border border-input", checked && "border-primary bg-primary text-primary-foreground")}>
                  {checked && <Check />}
                </span>
                {option.label}
                <span className="sr-only">{checked ? " (dipilih)" : " (belum dipilih)"}</span>
              </CommandItem>
            )
          })}
        </CommandGroup>
      </CommandList>
    </Command>
  )
}
