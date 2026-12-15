import { cleanup, render, screen, waitFor } from "@testing-library/react"
import { afterEach, expect, test, vi } from "vitest"

import { DashboardHome } from "@/components/dashboard/dashboard-home"
import { SensitivityTable } from "@/components/dashboard/SensitivityTable"
import type { MetricsResp, UnitMetric } from "@/lib/types"

vi.mock("@/hooks/use-filters", () => ({ useFilters: () => ({ filters: { semester: "Ganjil 2026/2027" }, setFilter: vi.fn() }) }))
vi.mock("@/hooks/use-session", () => ({ useSession: () => ({ user: { role: "viewer" } }) }))
vi.mock("@/lib/api", () => ({ apiGet: vi.fn().mockResolvedValue([{ code: "CPMK-LOW" }]) }))
vi.mock("@/components/dashboard/DataBanners", () => ({ DataBanners: () => null }))
vi.mock("@/components/followups/FollowupPanel", () => ({ FollowupPanel: () => null }))

afterEach(cleanup)

test("dashboard identifies low CPL, its contributor and sensitivity beside all threshold states", async () => {
  const units: UnitMetric[] = [
    { level: "cpl", code: "CPL-LOW", title: "Analisis", n: 24, rata_skor: 58, pct_capai: 42, status: "BELUM" },
    { level: "cpl", code: "CPL-MET", title: "Etika", n: 24, rata_skor: 78, pct_capai: 79, status: "TERCAPAI" },
    { level: "cpl", code: "CPL-SMALL", title: "Riset", n: 2, rata_skor: 80, pct_capai: 50, status: "N_KECIL" },
  ]
  const metrics: MetricsResp = {
    formula_version: "cpl-aggregate-v2", mapping_status: "RESMI", v1_cpls: [], units,
    params: { skor_min: 66, proporsi_min: 0.75, min_n: 5, is_official: true },
  }
  render(
    <>
      <DashboardHome course="SI2514024" catalog={{ loading: false, error: null, retry: vi.fn(), data: { courses: ["SI2514024"] } } as never}
        metrics={{ loading: false, error: null, retry: vi.fn(), data: metrics } as never} query="course_code=SI2514024" cpls={units} />
      <SensitivityTable data={{ semester: "Ganjil 2026/2027", rows: [
        { skor_min: 66, pct_capai: 42, n: 24, status: "BELUM" },
        { skor_min: 60, pct_capai: 58, n: 24, status: "TERCAPAI" },
      ] }} />
    </>
  )

  expect(screen.getAllByText("CPL-LOW").length).toBeGreaterThan(0)
  expect(screen.getAllByText("CPL-MET").length).toBeGreaterThan(0)
  expect(screen.getAllByText("CPL-SMALL").length).toBeGreaterThan(0)
  expect(screen.getAllByText("Di bawah ambang").length).toBeGreaterThan(0)
  expect(screen.getAllByText("Tercapai").length).toBeGreaterThan(0)
  expect(screen.getByText("Data terlalu sedikit")).toBeTruthy()
  await waitFor(() => expect(screen.getByText("CPMK-LOW")).toBeTruthy())
  expect(screen.getByText("skor_min")).toBeTruthy()
  expect(screen.getAllByText("66").length).toBeGreaterThan(0)
})
