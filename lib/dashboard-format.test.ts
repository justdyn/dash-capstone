import assert from "node:assert/strict"
import { describe, it } from "node:test"

import { formatMetric, metricsQuery, parseFilters, statusLabel } from "./dashboard-format.ts"

describe("dashboard format", () => {
  it("reads filters from the URL", () => {
    const filters = parseFilters(
      new URLSearchParams("semester=Ganjil+2024&class=A&angkatan=2022&course=SI2514024&source=NOPE")
    )
    assert.equal(filters.semester, "Ganjil 2024")
    assert.equal(filters.class, "A")
    assert.equal(filters.angkatan, "2022")
    assert.equal(filters.course, "SI2514024")
    assert.equal("source" in filters, false)
  })

  it("maps status codes to Indonesian labels", () => {
    assert.equal(statusLabel("TERCAPAI"), "Tercapai")
    assert.equal(statusLabel("BELUM"), "Belum tercapai")
    assert.equal(statusLabel("N_KECIL"), "Data terlalu sedikit")
  })

  it("renders a missing number as an em dash", () => {
    assert.equal(formatMetric(null), "—")
    assert.equal(formatMetric(undefined), "—")
    assert.equal(formatMetric(64), "64.0")
  })

  it("builds the metrics query from filters", () => {
    const query = metricsQuery({
      semester: "Ganjil 2024/2025",
      class: "A",
      angkatan: "2022",
      course: "SI2514024",
    })
    assert.equal(
      query,
      "course_code=SI2514024&semester=Ganjil+2024%2F2025&class_section=A&angkatan=2022"
    )
    assert.equal(metricsQuery({ semester: "", class: "", angkatan: "", course: "" }), null)
  })
})
