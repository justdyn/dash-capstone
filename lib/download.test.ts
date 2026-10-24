import assert from "node:assert/strict"
import { describe, it } from "node:test"

import { filenameFromDisposition } from "./api.ts"

describe("download filename", () => {
  it("reads the attachment name", () => {
    assert.equal(filenameFromDisposition('attachment; filename="SI2514024-cpl.csv"'), "SI2514024-cpl.csv")
    assert.equal(filenameFromDisposition(null), "cpl-export")
  })
})
