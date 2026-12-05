import { describe, it } from "node:test"
import assert from "node:assert"
import { sidebarOpenFromCookie } from "./sidebar-state.ts"

describe("sidebarOpenFromCookie", () => {
  it("opens only when the preference is true", () => {
    assert.equal(sidebarOpenFromCookie(undefined), false)
    assert.equal(sidebarOpenFromCookie("true"), true)
    assert.equal(sidebarOpenFromCookie("nope"), false)
  })

  it("false collapses", () => {
    assert.equal(sidebarOpenFromCookie("false"), false)
  })
})
