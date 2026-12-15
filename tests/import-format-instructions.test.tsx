import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, expect, test, vi } from "vitest"

import { ImportFormDialog } from "@/components/import/import-form-dialog"
import * as api from "@/lib/api"

afterEach(() => {
  cleanup()
  api.clearToken()
  vi.restoreAllMocks()
})

test("import preview explains the sheet header and first score row", async () => {
  api.setToken("preview-token")
  vi.spyOn(api, "previewSimkur").mockResolvedValue({
    course_code: "IF101",
    course_name: "Pemrograman Web",
    class_section: "A",
    student_count: 1,
    weight_sum: 100,
    components: [{ simkur_code: "1", label: "Minggu 1\n100\nTugas", suggested_weight: 100 }],
    warnings: [],
    categories: [],
  })
  render(<ImportFormDialog open batch={null} formKey={0} returnFocusId="import" onOpenChange={vi.fn()} onSaved={vi.fn()} />)

  fireEvent.change(screen.getByLabelText("Berkas Excel (.xlsx)"), {
    target: { files: [new File(["xlsx"], "nilai.xlsx", { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" })] },
  })
  expect(await screen.findByText(/Dibaca dari baris 1–3 lembar Nilai Mahasiswa/)).toBeTruthy()
  expect(screen.getByText(/data mulai dari baris 4/i)).toBeTruthy()
})
