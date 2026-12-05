import assert from "node:assert/strict"
import { test } from "node:test"
import { activeFilters, filterDefaults, normalizeSearch, withFilter, type SearchFilter } from "./filter-values.ts"

const filters: SearchFilter[] = [
  { id: "scope", label: "Cakupan", type: "select", value: "", defaultValue: "", options: [] },
  { id: "course", label: "Mata kuliah", type: "select", value: "SI01", defaultValue: "", options: [], when: (values) => values.scope === "mk" },
  { id: "role", label: "Peran", type: "multi", value: ["admin", "dosen"], defaultValue: [], options: [
    { label: "Admin", value: "admin" }, { label: "Dosen", value: "dosen" },
  ] },
]

test("normalizes whitespace and accepts a single character", () => {
  assert.equal(normalizeSearch("  Rifat \t Ali "), "Rifat Ali")
  assert.equal(normalizeSearch(" 1 "), "1")
  assert.equal(normalizeSearch("  "), "")
})

test("counts one chip per applied visible filter and presents option labels", () => {
  assert.deepEqual(activeFilters(filters).map(({ filter, label }) => [filter.id, label]), [["role", "Peran: Admin, Dosen"]])
})

test("chip removal resets only its field; reset-all includes hidden fields", () => {
  assert.deepEqual(withFilter({ scope: "", course: "SI01", role: ["admin"] }, filters[2], []), { scope: "", course: "SI01", role: [] })
  assert.deepEqual(filterDefaults(filters), { scope: "", course: "", role: [] })
})
