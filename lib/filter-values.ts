export type FilterValue = string | boolean | string[]
export type FilterValues = Record<string, FilterValue>
export type FilterOption = { value: string; label: string }

export type SearchFilter = {
  id: string
  label: string
  when?: (values: FilterValues) => boolean
} & (
  | { type: "select"; options: FilterOption[]; value: string; defaultValue: string }
  | { type: "multi"; options: FilterOption[]; value: string[]; defaultValue: string[] }
  | { type: "switch"; value: boolean; defaultValue: boolean }
  | { type: "text"; value: string; defaultValue: string }
)

export function normalizeSearch(value: string) {
  return value.trim().replace(/\s+/g, " ")
}

export function filterValues(filters: SearchFilter[]): FilterValues {
  return Object.fromEntries(filters.map((field) => [field.id, field.type === "text" ? normalizeSearch(field.value) : field.value]))
}

export function filterDefaults(filters: SearchFilter[]): FilterValues {
  return Object.fromEntries(filters.map((field) => [field.id, field.defaultValue]))
}

export function filterChanged(value: FilterValue, defaultValue: FilterValue) {
  if (Array.isArray(value) && Array.isArray(defaultValue)) {
    return value.length !== defaultValue.length || value.some((item) => !defaultValue.includes(item))
  }
  return value !== defaultValue
}

export function withFilter(values: FilterValues, filter: SearchFilter, value = filter.defaultValue) {
  return { ...values, [filter.id]: value }
}

export function activeFilters(filters: SearchFilter[], values = filterValues(filters)) {
  return filters.flatMap<{ filter: SearchFilter; label: string }>((filter) => {
    const value = values[filter.id]
    if (filter.when?.(values) === false || !filterChanged(value, filter.defaultValue)) return []
    if (filter.type === "switch") return [{ filter, label: filter.label }]
    const optionLabel = (key: string) =>
      "options" in filter ? filter.options.find((option) => option.value === key)?.label ?? key : key
    const label = (Array.isArray(value) ? value : [String(value)]).map(optionLabel).join(", ")
    return [{ filter, label: `${filter.label}: ${label}` }]
  })
}

export function splitFilterValues(value: string | null) {
  return [...new Set((value ?? "").split(",").map((item) => item.trim()).filter(Boolean))]
}
