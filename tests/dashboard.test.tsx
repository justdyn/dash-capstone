import { cleanup, render, screen } from "@testing-library/react"
import { afterEach, expect, test, vi } from "vitest"

import { CplKpiCard } from "@/components/dashboard/CplKpiCard"
import { apiSend, clearToken, setToken } from "@/lib/api"
import { formatMetric } from "@/lib/dashboard-format"

afterEach(() => {
  cleanup()
  clearToken()
  vi.unstubAllGlobals()
})

test("formats decimal scores and distinguishes missing scores from zero", () => {
  expect(formatMetric(82.5, 2)).toBe("82,50")
  expect(formatMetric(0)).toBe("0,0")
  expect(formatMetric(null)).toBe("—")
})

test("renders attainment and sample size for a CPL", () => {
  render(
    <CplKpiCard
      unit={{
        level: "cpl",
        code: "CPL-01",
        title: "Analisis kebutuhan",
        pct_capai: 82.5,
        n: 20,
        rata_skor: 77,
        status: "TERCAPAI",
      }}
      params={{ skor_min: 66, proporsi_min: 0.75, min_n: 5, is_official: true }}
    />,
  )
  expect(screen.getByText("CPL-01")).toBeTruthy()
  expect(screen.getByText("Analisis kebutuhan")).toBeTruthy()
  expect(screen.getByText("82,5%")).toBeTruthy()
  expect(screen.getByText("n 20")).toBeTruthy()
})

test("returns FastAPI validation detail keyed by the edited field", async () => {
  setToken("test-token")
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(
    Response.json({ detail: [{ loc: ["body", "skor_min"], msg: "Outside range" }] }, { status: 422 }),
  ))

  await expect(apiSend("PUT", "/api/v1/thresholds", { skor_min: 101 })).rejects.toMatchObject({
    message: "Outside range",
    fields: { skor_min: "Outside range" },
  })
})
