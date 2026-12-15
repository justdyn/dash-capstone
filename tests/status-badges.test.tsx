import { cleanup, render, screen } from "@testing-library/react"
import { afterEach, expect, test } from "vitest"

import { StatusBadge } from "@/components/dashboard/StatusBadge"

afterEach(cleanup)

test("all CPL threshold states have distinct text labels and non-color cues", () => {
  render(
    <>
      <StatusBadge status="TERCAPAI" />
      <StatusBadge status="BELUM" />
      <StatusBadge status="N_KECIL" />
    </>,
  )

  expect(screen.getByText("Tercapai")).toBeTruthy()
  expect(screen.getByText("Di bawah ambang")).toBeTruthy()
  expect(screen.getByText("Data terlalu sedikit")).toBeTruthy()
})
