import { describe, it } from "node:test"
import assert from "node:assert"

describe("cpl-filter", () => {
  it("selectedCplCodes literals", async () => {
    const { selectedCplCodes } = await import("./cpl-filter.ts")
    assert.deepStrictEqual(selectedCplCodes(["CPL-1","CPL-2"], ""), ["CPL-1","CPL-2"])
    assert.deepStrictEqual(selectedCplCodes(["CPL-1","CPL-2"], "CPL-2"), ["CPL-2"])
    assert.deepStrictEqual(selectedCplCodes(["CPL-1","CPL-2"], "CPL-9"), [])
  })

  it("unmetCplCodes literals", async () => {
    const { unmetCplCodes } = await import("./cpl-filter.ts")
    const rows = [
      { code: "CPL-1", percent: 80, met_threshold: true },
      { code: "CPL-2", percent: 60, met_threshold: false },
      { code: "CPL-3", percent: null, met_threshold: false },
      { code: "CPL-4", percent: 50, met_threshold: false },
    ]
    assert.deepStrictEqual(unmetCplCodes(rows, ""), ["CPL-2", "CPL-4"])
    assert.deepStrictEqual(unmetCplCodes(rows, "CPL-1"), [])
    assert.deepStrictEqual(unmetCplCodes(rows, "CPL-2"), ["CPL-2"])
    assert.deepStrictEqual(unmetCplCodes(rows, "CPL-9"), [])
  })
})
