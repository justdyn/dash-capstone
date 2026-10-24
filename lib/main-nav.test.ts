import { describe, it } from "node:test"
import assert from "node:assert"
import { mainNav, isNavActive, visibleNav } from "./main-nav.ts"

describe("main-nav", () => {
  it("hrefs in order and adminOnly correct", () => {
    const urls = mainNav.map((n) => n.url)
    assert.deepStrictEqual(urls, ["/", "/students", "/import", "/export"])
    assert.strictEqual(mainNav[0].adminOnly, undefined)
    assert.strictEqual(mainNav[1].adminOnly, undefined)
    assert.strictEqual(mainNav[2].adminOnly, true)
    assert.strictEqual(mainNav[3].adminOnly, undefined)
  })

  it("admin sees all; viewer sees Dasbor, Daftar and Ekspor", () => {
    const adminItems = visibleNav(true)
    assert.deepStrictEqual(
      adminItems.map((i) => i.title),
      ["Dasbor", "Daftar", "Impor", "Ekspor"]
    )
    const viewerItems = visibleNav(false)
    assert.deepStrictEqual(
      viewerItems.map((i) => i.title),
      ["Dasbor", "Daftar", "Ekspor"]
    )
  })

  it("active rules", () => {
    assert.strictEqual(isNavActive("/", "/"), true)
    assert.strictEqual(isNavActive("/import", "/import"), true)
    assert.strictEqual(isNavActive("/import/extra", "/import"), true)
    assert.strictEqual(isNavActive("/", "/import"), false)
    assert.strictEqual(isNavActive("/students/221", "/students"), true)
  })
})
