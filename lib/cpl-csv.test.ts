import { describe, it } from "node:test"
import assert from "node:assert"

describe("cpl-csv", () => {
  it("fixture SI2514024 produces full CSV", async () => {
    const { courseSummaryToCsv } = await import("./cpl-csv.ts")
    const summary = {
      course_code: "SI2514024",
      course_name: "Basis Data, Lanjut",
      semester: null,
      threshold_percent: 70,
      student_count: 2,
      formula_version: "v1",
      cpls: [
        { code: "CPL-1", title: "Satu", percent: 80, student_count: 2, met_threshold: true },
        { code: "CPL-2", title: "Dua", percent: null, student_count: 0, met_threshold: false },
      ],
    }
    const csv = courseSummaryToCsv(summary, "2026-10-20T01:33:00.000Z")
    assert.strictEqual(csv.startsWith("﻿"), true)
    assert.ok(csv.includes('"Basis Data, Lanjut"'))
    assert.ok(csv.includes("CPL-1"))
    assert.ok(csv.includes("CPL-2"))
    assert.ok(csv.includes(",Dua,,0,"))
    assert.ok(csv.includes("exported_at,2026-10-20T01:33:00.000Z\n"))
  })

  it("empty cpls = BOM + header only", async () => {
    const { courseSummaryToCsv } = await import("./cpl-csv.ts")
    const csv = courseSummaryToCsv({
      course_code: "X", course_name: null, semester: null,
      threshold_percent: 70, student_count: 0, formula_version: "v1", cpls: [],
    }, "2026-10-20T01:33:00.000Z")
    assert.strictEqual(csv, "﻿exported_at,2026-10-20T01:33:00.000Z\ncourse_code,course_name,semester,threshold_percent,student_count,formula_version,cpl_code,cpl_title,percent,cpl_student_count,met_threshold\n")
  })
})
