import { describe, it } from "node:test"
import assert from "node:assert"
import {
  LAYOUT_PREF_DEFAULTS,
  layoutPrefsFromCookieString,
} from "./layout-prefs.ts"

const KNOWN = {
  sidebar_variant: "inset",
  sidebar_collapsible: "offcanvas",
  content_layout: "full-width",
  navbar_style: "scroll",
} as const

function cookie(value: string) {
  return `other=1; dash_layout_prefs=${value}`
}

describe("layout-prefs", () => {
  it("missing cookie is the template defaults", () => {
    assert.deepStrictEqual(layoutPrefsFromCookieString(undefined), {
      sidebar_variant: "sidebar",
      sidebar_collapsible: "icon",
      content_layout: "centered",
      navbar_style: "sticky",
    })
    assert.deepStrictEqual(
      layoutPrefsFromCookieString(""),
      LAYOUT_PREF_DEFAULTS
    )
  })

  it("invalid json falls back to defaults", () => {
    assert.deepStrictEqual(
      layoutPrefsFromCookieString(cookie("not-json")),
      LAYOUT_PREF_DEFAULTS
    )
  })

  it("unknown values fall back per key", () => {
    const raw = encodeURIComponent(
      JSON.stringify({
        sidebar_variant: "nope",
        sidebar_collapsible: "offcanvas",
        content_layout: "full-width",
        navbar_style: "scroll",
      })
    )
    assert.deepStrictEqual(layoutPrefsFromCookieString(cookie(raw)), {
      sidebar_variant: "sidebar",
      sidebar_collapsible: "offcanvas",
      content_layout: "full-width",
      navbar_style: "scroll",
    })
  })

  it("known layout values round-trip from the cookie", () => {
    const raw = encodeURIComponent(JSON.stringify(KNOWN))
    assert.deepStrictEqual(layoutPrefsFromCookieString(cookie(raw)), KNOWN)
  })
})
