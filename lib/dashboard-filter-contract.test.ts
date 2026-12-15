import assert from "node:assert/strict"
import test from "node:test"

import { metricsQuery, updateDashboardParams } from "./dashboard-format.ts"

test("combined dashboard filters reach the query and reset clears each filter", () => {
  const filters = { course: "IF101", semester: "2026/2027-1", class: "A", angkatan: "2024" }
  assert.equal(
    metricsQuery(filters),
    "course_code=IF101&semester=2026%2F2027-1&class_section=A&angkatan=2024",
  )

  const reset = updateDashboardParams(
    new URLSearchParams("tab=kelas&course=IF101&semester=2026%2F2027-1&class=A&angkatan=2024"),
    { course: "", semester: "", class: "", angkatan: "" },
  )
  assert.equal(reset.toString(), "tab=kelas")
})
