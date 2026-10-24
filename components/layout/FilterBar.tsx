"use client"

import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import type { DashFilters } from "@/lib/dashboard-format"
import type { FiltersRead } from "@/lib/types"

const ALL = "__all"

function FilterSelect({
  label,
  value,
  onChange,
  options,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  options: { value: string; label: string }[]
}) {
  return (
    <div className="flex min-w-36 flex-1 flex-col gap-1">
      <Label>{label}</Label>
      <Select value={value || ALL} onValueChange={(next) => onChange(next === ALL ? "" : next)}>
        <SelectTrigger className="w-full" aria-label={label}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {options.map((option) => (
            <SelectItem key={option.value || ALL} value={option.value || ALL}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
}

export function FilterBar({
  filters,
  options,
  onChange,
}: {
  filters: DashFilters
  options: FiltersRead | null
  onChange: (key: keyof DashFilters, value: string) => void
}) {
  const courses = options?.courses ?? []
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
      <FilterSelect
        label="Semester"
        value={filters.semester}
        onChange={(value) => onChange("semester", value)}
        options={[
          { value: "", label: "Terbaru" },
          ...(options?.semesters ?? []).map((item) => ({ value: item, label: item })),
        ]}
      />
      <FilterSelect
        label="Kelas"
        value={filters.class}
        onChange={(value) => onChange("class", value)}
        options={[
          { value: "", label: "Semua kelas" },
          ...(options?.classes ?? []).map((item) => ({ value: item, label: item })),
        ]}
      />
      <FilterSelect
        label="Angkatan"
        value={filters.angkatan}
        onChange={(value) => onChange("angkatan", value)}
        options={[
          { value: "", label: "Semua angkatan" },
          ...(options?.angkatan ?? []).map((item) => ({ value: String(item), label: String(item) })),
        ]}
      />
      <FilterSelect
        label="Mata kuliah"
        value={filters.course}
        onChange={(value) => onChange("course", value)}
        options={
          courses.length
            ? courses.map((item) => ({ value: item, label: item }))
            : [{ value: "", label: "Belum ada" }]
        }
      />
    </div>
  )
}
