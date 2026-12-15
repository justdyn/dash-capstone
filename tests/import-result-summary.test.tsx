import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, expect, test, vi } from "vitest"

import ImportPage from "@/app/(app)/import/page"
import type { ImportResult } from "@/lib/types"

const mockImport = vi.hoisted(() => ({ onSaved: null as ((result: ImportResult) => void) | null }))

vi.mock("@/lib/api", () => ({ getToken: () => "admin-token", listImports: vi.fn().mockResolvedValue([]) }))
vi.mock("@/components/import/imports-table", () => ({
  ImportsTable: () => <div />,
}))
vi.mock("@/components/import/import-form-dialog", () => ({
  ImportFormDialog: ({ onSaved }: { onSaved: (result: ImportResult) => void }) => {
    mockImport.onSaved = onSaved
    return <button onClick={() => onSaved(result)}>Selesaikan impor uji</button>
  },
}))
vi.mock("@/components/import/delete-import-dialog", () => ({ DeleteImportDialog: () => null }))

afterEach(() => {
  cleanup()
  mockImport.onSaved = null
})

const result = {
  course_code: "IF101",
  class_section: "A",
  angkatan: 2024,
  students: { created: 2, updated: 1, unchanged: 0, angkatan_changed: 0 },
  unmapped_components: [{ simkur_code: "7", label: "Ujian Tengah Semester", weight: 20 }],
  mapped_weight_pct: 80,
} as unknown as ImportResult

test("import result summarizes students and warns about unlinked component weight", async () => {
  render(<ImportPage />)
  fireEvent.click(await screen.findByRole("button", { name: "Selesaikan impor uji" }))

  expect(screen.getByText(/Impor IF101 kelas A berhasil/)).toBeTruthy()
  expect(screen.getByText(/2 mahasiswa baru, 1 diperbarui, 0 tidak berubah/)).toBeTruthy()
  expect(screen.getByText(/1 komponen \(20% bobot\) belum terhubung ke sub-CPMK/)).toBeTruthy()
  expect(screen.getByText(/Ujian Tengah Semester \(ID 7, bobot 20\)/)).toBeTruthy()
})
