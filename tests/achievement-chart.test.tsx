import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, expect, test } from "vitest"

import { AchievementBarChart } from "@/components/dashboard/AchievementBarChart"
import type { UnitMetric } from "@/lib/types"

afterEach(cleanup)

test("CPL achievement chart switches to a labeled table with status badges", () => {
  const units = [{
    level: "cpl",
    code: "CPL-01",
    title: "Analisis kebutuhan",
    pct_capai: 62.5,
    n: 8,
    rata_skor: 70,
    status: "BELUM",
  }] as UnitMetric[]
  render(<AchievementBarChart units={units} line={75} />)

  expect(screen.getByText("Capaian CPL")).toBeTruthy()
  expect(screen.getByRole("button", { name: "Tampilkan sebagai tabel" })).toBeTruthy()
  fireEvent.click(screen.getByRole("button", { name: "Tampilkan sebagai tabel" }))

  expect(screen.getByRole("columnheader", { name: "CPL" })).toBeTruthy()
  expect(screen.getByRole("columnheader", { name: "% capaian" })).toBeTruthy()
  expect(screen.getByRole("columnheader", { name: "Status" })).toBeTruthy()
  expect(screen.getByText("CPL-01")).toBeTruthy()
  expect(screen.getByText("62,5")).toBeTruthy()
  expect(screen.getByText("Di bawah ambang")).toBeTruthy()
  expect(screen.getByRole("button", { name: "Tampilkan sebagai grafik" })).toBeTruthy()
})
