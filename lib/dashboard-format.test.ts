import assert from "node:assert/strict"
import { describe, it } from "node:test"

import { classRedirectQuery, formatMetric, metricsQuery, parseFilters, statusLabel, updateDashboardParams } from "./dashboard-format.ts"

describe("dashboard format", () => {
  it("moves only legacy class filters and prefers explicit class-tab keys", () => {
    const query = classRedirectQuery(new URLSearchParams("course=OLD&k_course=NEW&class=A&semester=Genap&angkatan=2024&cpl=CPL-08"))
    assert.equal(query.get("k_course"), "NEW")
    assert.equal(query.get("k_class"), "A")
    assert.equal(query.get("k_semester"), "Genap")
    assert.equal(query.get("tab"), "kelas")
    assert.equal(query.has("course"), false)
    assert.equal(query.get("angkatan"), "2024")
    assert.equal(query.get("cpl"), "CPL-08")
  })

  it("updates or clears only the active tab's parameters", () => {
    const current = new URLSearchParams("tab=peta&semester=Genap&k_class=B&t_status=OPEN&t_q=PIC&k_q=2424&r_q=SI01&cpl=CPL-08&p_q=old")
    const next = updateDashboardParams(current, { p_q: "", p_status: "RESMI", p_unset: "1" })
    assert.equal(next.toString(), "tab=peta&semester=Genap&k_class=B&t_status=OPEN&t_q=PIC&k_q=2424&r_q=SI01&cpl=CPL-08&p_status=RESMI&p_unset=1")
    assert.equal(current.get("p_q"), "old")
  })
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
    assert.equal(formatMetric(64), "64,0")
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
