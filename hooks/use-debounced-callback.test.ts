import assert from "node:assert/strict"
import { test } from "node:test"
import { createDebouncedCallback } from "./use-debounced-callback.ts"

test("debounce waits after the last call and passes the latest arguments", (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] })
  const calls: string[] = []
  const call = createDebouncedCallback((value: string) => calls.push(value), 300)
  call("r")
  t.mock.timers.tick(250)
  call("rifat")
  t.mock.timers.tick(299)
  assert.deepEqual(calls, [])
  t.mock.timers.tick(1)
  assert.deepEqual(calls, ["rifat"])
})

test("flush commits once, and cancel (used on unmount) drops pending work", (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] })
  const calls: string[] = []
  const call = createDebouncedCallback((value: string) => calls.push(value), 200)
  call("first")
  call.flush()
  call.flush()
  call("discard")
  call.cancel()
  t.mock.timers.tick(200)
  assert.deepEqual(calls, ["first"])
})
