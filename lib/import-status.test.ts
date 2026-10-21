import assert from "node:assert"
import { test } from "node:test"

import { filterImportBatches, importStatusBadge } from "./import-status.ts"

test("importStatusBadge maps success to Berhasil on the primary badge", () => {
  assert.deepStrictEqual(importStatusBadge("success"), {
    label: "Berhasil",
    variant: "default",
  })
})

test("importStatusBadge keeps any other status text on the destructive badge", () => {
  assert.deepStrictEqual(importStatusBadge("failed"), {
    label: "failed",
    variant: "destructive",
  })
})

const batches = [
  {
    course_code: "SI101",
    semester: "2024-1",
    class_section: "A",
    filename: "a.xlsx",
    status: "success",
  },
  {
    course_code: "SI101",
    semester: "2024-1",
    class_section: "B",
    filename: "b.xlsx",
    status: "failed",
  },
  {
    course_code: "SI202",
    semester: "2024-2",
    class_section: null,
    filename: "c.xlsx",
    status: "success",
  },
]

test("filterImportBatches applies search and status together", () => {
  assert.deepStrictEqual(
    filterImportBatches(batches, "SI101", "success").map((batch) => batch.filename),
    ["a.xlsx"]
  )
  assert.deepStrictEqual(
    filterImportBatches(batches, "", "all").map((batch) => batch.filename),
    ["a.xlsx", "b.xlsx", "c.xlsx"]
  )
})
