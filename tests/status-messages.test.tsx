// Regression check for distinct empty, filter-empty, and technical-error states.
import { cleanup, render, screen } from "@testing-library/react"
import { afterEach, expect, test, vi } from "vitest"

import { DashboardHome } from "@/components/dashboard/dashboard-home"

const mocks = vi.hoisted(() => ({ filters: { filters: {}, setFilter: vi.fn() }, user: { role: "viewer" } }))
vi.mock("@/hooks/use-filters", () => ({ useFilters: () => mocks.filters }))
vi.mock("@/hooks/use-session", () => ({ useSession: () => ({ user: mocks.user }) }))
vi.mock("@/lib/api", () => ({ apiGet: vi.fn() }))
vi.mock("@/components/dashboard/AchievementBarChart", () => ({ AchievementBarChart: () => null }))
vi.mock("@/components/dashboard/CplKpiCard", () => ({ CplKpiCard: () => null }))
vi.mock("@/components/dashboard/DataBanners", () => ({ DataBanners: () => null }))
vi.mock("@/components/dashboard/GapTable", () => ({ GapTable: () => null }))
vi.mock("@/components/followups/FollowupPanel", () => ({ FollowupPanel: () => null }))
vi.mock("@/components/followups/followup-sheet", () => ({ CreateFollowupButton: () => null }))

afterEach(cleanup)

const emptyData = { loading: false, error: null, retry: vi.fn() }

test("empty data, no filter results, and technical failures have safe distinct messages", () => {
  const catalog = { ...emptyData, data: { courses: [] } }
  const metrics = { ...emptyData, data: { units: [], params: {} } }
  const renderPage = () => render(<DashboardHome course="IF101" catalog={catalog as never} metrics={metrics as never} query="" cpls={[]} />)
  renderPage()
  expect(screen.getByText("Belum ada data impor")).toBeTruthy()
  cleanup()

  const filteredMetrics = { ...emptyData, data: { units: [], params: {} } }
  render(<DashboardHome course="IF101" catalog={{ ...emptyData, data: { courses: ["IF101"] } } as never} metrics={filteredMetrics as never} query="semester=2026%2F2027-1" cpls={[]} />)
  expect(screen.getByText("Belum ada data CPL untuk filter ini")).toBeTruthy()
  cleanup()

  const technical = "SQLAlchemy connection refused at db.internal:5432"
  render(<DashboardHome course="IF101" catalog={{ ...emptyData, data: { courses: ["IF101"] } } as never} metrics={{ ...emptyData, error: technical } as never} query="course_code=IF101" cpls={[]} />)
  expect(screen.getByText("Gagal memuat")).toBeTruthy()
  expect(screen.queryByText(technical)).toBeNull()
  expect(screen.getByRole("button", { name: "Coba lagi" })).toBeTruthy()
})
