import assert from "node:assert"
import { test } from "node:test"

import { pageWindow } from "./page-window.ts"

test("pageWindow lists every page when there are three or fewer", () => {
  assert.deepStrictEqual(pageWindow(1, 1), [1])
  assert.deepStrictEqual(pageWindow(2, 2), [1, 2])
  assert.deepStrictEqual(pageWindow(3, 3), [1, 2, 3])
})

test("pageWindow shows the first three pages near the start", () => {
  assert.deepStrictEqual(pageWindow(1, 10), [1, 2, 3])
  assert.deepStrictEqual(pageWindow(2, 10), [1, 2, 3])
})

test("pageWindow shows the last three pages near the end", () => {
  assert.deepStrictEqual(pageWindow(9, 10), [8, 9, 10])
  assert.deepStrictEqual(pageWindow(10, 10), [8, 9, 10])
  assert.deepStrictEqual(pageWindow(3, 4), [2, 3, 4])
})

test("pageWindow centers a three-page window in the middle", () => {
  assert.deepStrictEqual(pageWindow(5, 10), [4, 5, 6])
  assert.deepStrictEqual(pageWindow(2, 4), [1, 2, 3])
})
