import { describe, it } from "node:test"
import assert from "node:assert"
import { mainNav, isNavActive, visibleNav } from "./main-nav.ts"

describe("main-nav", () => {
  it("hrefs in order and adminOnly correct", () => {
    const urls = mainNav.map((n) => n.url)
    assert.deepStrictEqual(urls, ["/", "/students", "/import", "/mapping", "/export", "/users"])
    assert.deepStrictEqual(
      mainNav.filter((n) => n.adminOnly).map((n) => n.url),
      ["/import", "/mapping", "/users"]
    )
  })

  it("admin sees all; non-admin sees everything except Impor and Pengguna", () => {
    const adminItems = visibleNav(true)
    assert.deepStrictEqual(
      adminItems.map((i) => i.title),
      ["Dasbor", "Mahasiswa", "Impor", "Pemetaan", "Ekspor", "Pengguna"]
    )
    const viewerItems = visibleNav(false)
    assert.deepStrictEqual(
      viewerItems.map((i) => i.title),
      ["Dasbor", "Mahasiswa", "Ekspor"]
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
