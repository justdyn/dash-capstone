import { cleanup, render, screen } from "@testing-library/react"
import { afterEach, expect, test, vi } from "vitest"

import { ClassDashboard } from "@/components/class-dashboard/class-dashboard"

const mocks = vi.hoisted(() => ({ useApi: vi.fn() }))

vi.mock("@/hooks/use-filters", () => ({ useFilters: () => ({ params: new URLSearchParams() }) }))
vi.mock("@/hooks/use-session", () => ({ useSession: () => ({ user: { role: "admin" } }) }))
vi.mock("@/hooks/use-api", () => ({ useApi: mocks.useApi }))
vi.mock("@/components/dashboard/dashboard-filters", () => ({ DashboardFilters: () => null }))
vi.mock("@/components/class-dashboard/kpi-cards", () => ({ KpiCards: () => null }))
vi.mock("@/components/class-dashboard/score-charts", () => ({ ScoreCharts: () => null }))
vi.mock("@/components/class-dashboard/student-table", () => ({ StudentTable: () => null }))
vi.mock("@/components/dashboard/section-card", () => ({ SectionCard: () => null }))

afterEach(cleanup)

test("class dashboard displays semester and import timestamp from the current sheet", () => {
  const importedAt = "2026-12-15T04:00:00Z"
  mocks.useApi.mockReturnValue({
    data: {
      students: [],
      kpis: [],
      meta: {
        nama_mk: "Pemrograman Web",
        kode_mk: "IF101",
        kelas: "A",
        semester: "2026/2027-1",
        mapping_status: "RESMI",
        batch_id: "12345678-90ab-cdef",
        imported_at: importedAt,
      },
    },
    loading: false,
    error: null,
    retry: vi.fn(),
  })
  render(
    <ClassDashboard
      catalog={{ data: { courses: ["IF101"], latest_course: "IF101" }, loading: false, error: null } as never}
    />,
  )
  expect(screen.getByText("2026/2027-1")).toBeTruthy()
  expect(screen.getByText(new RegExp(new Date(importedAt).toLocaleString("id-ID")))).toBeTruthy()
})

test("class dashboard shows an empty-data notice when the import catalog is empty", () => {
  mocks.useApi.mockReturnValue({ data: null, loading: false, error: null, retry: vi.fn() })
  render(<ClassDashboard catalog={{ data: { courses: [] }, loading: false, error: null } as never} />)
  expect(screen.getByText("Belum ada data kelas")).toBeTruthy()
  expect(screen.getByText(/Belum ada batch impor/)).toBeTruthy()
})
