"use client"

import * as React from "react"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Spinner } from "@/components/ui/spinner"
import { getToken, importSimkur, ImportValidationError } from "@/lib/api"
import type { ImportBatch, ImportErrorItem } from "@/lib/types"

function ImportForm({
  batch,
  onSaved,
}: {
  batch: ImportBatch | null
  onSaved: () => void
}) {
  const [file, setFile] = React.useState<File | null>(null)
  const [semester, setSemester] = React.useState(batch?.semester ?? "")
  const [courseCode, setCourseCode] = React.useState(batch?.course_code ?? "")
  const [classSection, setClassSection] = React.useState(batch?.class_section ?? "")
  const [pending, setPending] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const [errors, setErrors] = React.useState<ImportErrorItem[]>([])

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault()
    if (!file) return
    setError(null)
    setErrors([])
    const token = getToken()
    if (!token) {
      setError("Sesi berakhir. Masuk lagi.")
      return
    }
    setPending(true)
    try {
      await importSimkur(token, file, semester, courseCode, classSection)
      onSaved()
    } catch (err) {
      if (err instanceof ImportValidationError) {
        setError(err.message)
        setErrors(err.errors)
      } else {
        setError(err instanceof Error ? err.message : "Gagal impor")
      }
    } finally {
      setPending(false)
    }
  }

  return (
    <form onSubmit={onSubmit}>
      <DialogHeader>
        <DialogTitle>{batch ? "Ubah impor" : "Impor baru"}</DialogTitle>
        <DialogDescription>
          {batch
            ? "Unggah berkas Excel baru. Semester, kode, dan kelas terisi dari batch ini."
            : "Lembar “Nilai Mahasiswa”. Semester wajib. Kode dan kelas opsional."}
        </DialogDescription>
      </DialogHeader>
      <FieldGroup className="py-4">
        <Field>
          <FieldLabel htmlFor="file">Berkas Excel (.xlsx)</FieldLabel>
          <Input
            id="file"
            type="file"
            accept=".xlsx"
            required
            onChange={(event) => setFile(event.target.files?.[0] ?? null)}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="semester">Semester</FieldLabel>
          <Input
            id="semester"
            required
            placeholder="2024/2025-1"
            value={semester}
            onChange={(event) => setSemester(event.target.value)}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="course-code">Timpa kode mata kuliah</FieldLabel>
          <FieldDescription>Opsional. Kosong berarti kode dari baris RPS.</FieldDescription>
          <Input
            id="course-code"
            placeholder="SI2514024"
            value={courseCode}
            onChange={(event) => setCourseCode(event.target.value)}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="class-section">Timpa kelas</FieldLabel>
          <FieldDescription>Opsional. Kosong berarti kelas dari baris RPS.</FieldDescription>
          <Input
            id="class-section"
            placeholder="A"
            value={classSection}
            onChange={(event) => setClassSection(event.target.value)}
          />
        </Field>
        {error && !errors.length ? (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        ) : null}
        {errors.length ? (
          <Alert variant="destructive">
            <AlertTitle>{errors.length} kesalahan validasi</AlertTitle>
            <AlertDescription>
              <ul className="ml-4 list-disc">
                {errors.slice(0, 20).map((item, index) => (
                  <li key={index}>
                    {item.row ? `Baris ${item.row}` : "Berkas"}
                    {item.column ? `, kolom ${item.column}` : ""}: {item.message}
                  </li>
                ))}
              </ul>
              {errors.length > 20 ? <p className="mt-2">…dan {errors.length - 20} lainnya.</p> : null}
            </AlertDescription>
          </Alert>
        ) : null}
      </FieldGroup>
      <DialogFooter>
        <Button type="submit" disabled={pending || !file}>
          {pending ? (
            <>
              <Spinner data-icon="inline-start" /> Mengimpor…
            </>
          ) : (
            "Impor"
          )}
        </Button>
      </DialogFooter>
    </form>
  )
}

export function ImportFormDialog({
  open,
  batch,
  formKey,
  returnFocusId,
  onOpenChange,
  onSaved,
}: {
  open: boolean
  batch: ImportBatch | null
  formKey: number
  returnFocusId: string
  onOpenChange: (open: boolean) => void
  onSaved: () => void
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="sm:max-w-md"
        onCloseAutoFocus={(event) => {
          event.preventDefault()
          document.getElementById(returnFocusId)?.focus()
        }}
      >
        <ImportForm key={formKey} batch={batch} onSaved={onSaved} />
      </DialogContent>
    </Dialog>
  )
}
