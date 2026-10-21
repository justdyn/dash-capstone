import { describe, it } from "node:test"
import assert from "node:assert"
import { sidebarOpenFromCookie } from "./sidebar-state.ts"

describe("sidebarOpenFromCookie", () => {
  it("missing, true, or junk stays open", () => {
    assert.equal(sidebarOpenFromCookie(undefined), true)
    assert.equal(sidebarOpenFromCookie("true"), true)
    assert.equal(sidebarOpenFromCookie("nope"), true)
  })

  it("false collapses", () => {
    assert.equal(sidebarOpenFromCookie("false"), false)
  })
})
