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
import { getToken, importSimkur, ImportValidationError, previewSimkur } from "@/lib/api"
import type { ImportBatch, ImportComponentPreview, ImportErrorItem } from "@/lib/types"

function weightMap(columns: ImportComponentPreview[]): Record<string, string> {
  return Object.fromEntries(
    columns.map((column) => [
      column.simkur_code,
      column.suggested_weight == null ? "" : String(column.suggested_weight),
    ])
  )
}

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
  const [courseName, setCourseName] = React.useState("")
  const [classSection, setClassSection] = React.useState(batch?.class_section ?? "")
  const [angkatan, setAngkatan] = React.useState(batch?.angkatan ? String(batch.angkatan) : "")
  const [columns, setColumns] = React.useState<ImportComponentPreview[]>([])
  const [weights, setWeights] = React.useState<Record<string, string>>({})
  const [pending, setPending] = React.useState(false)
  const [previewing, setPreviewing] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const [errors, setErrors] = React.useState<ImportErrorItem[]>([])

  const year = Number(angkatan)
  const yearOk = Number.isInteger(year) && year >= 2015 && year <= 2035
  const weightsReady =
    columns.length > 0 && columns.every((column) => weights[column.simkur_code]?.trim())

  async function onFile(next: File | null) {
    setFile(next)
    setColumns([])
    setWeights({})
    setError(null)
    setErrors([])
    if (!next) return
    const token = getToken()
    if (!token) {
      setError("Sesi berakhir. Masuk lagi.")
      return
    }
    setPreviewing(true)
    try {
      const nextColumns = await previewSimkur(token, next)
      setColumns(nextColumns)
      setWeights(weightMap(nextColumns))
    } catch (err) {
      if (err instanceof ImportValidationError) {
        setError(err.message)
        setErrors(err.errors)
      } else {
        setError(err instanceof Error ? err.message : "Gagal membaca berkas")
      }
    } finally {
      setPreviewing(false)
    }
  }

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault()
    if (!file || !weightsReady || !yearOk) return
    setError(null)
    setErrors([])
    const token = getToken()
    if (!token) {
      setError("Sesi berakhir. Masuk lagi.")
      return
    }
    const numeric = Object.fromEntries(
      columns.map((column) => [column.simkur_code, Number(weights[column.simkur_code])])
    )
    setPending(true)
    try {
      await importSimkur(
        token,
        file,
        semester,
        courseCode,
        classSection,
        courseName,
        year,
        numeric
      )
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
          Lembar “Nilai Mahasiswa”. Semester, kode, nama, kelas, angkatan, dan bobot komponen wajib.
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
            onChange={(event) => void onFile(event.target.files?.[0] ?? null)}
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
          <FieldLabel htmlFor="course-code">Kode mata kuliah</FieldLabel>
          <Input
            id="course-code"
            required
            placeholder="SI2514024"
            value={courseCode}
            onChange={(event) => setCourseCode(event.target.value)}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="course-name">Nama mata kuliah</FieldLabel>
          {batch ? (
            <FieldDescription>Kosong mempertahankan nama yang sudah ada.</FieldDescription>
          ) : null}
          <Input
            id="course-name"
            required={!batch}
            placeholder="Pemrograman Web"
            value={courseName}
            onChange={(event) => setCourseName(event.target.value)}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="class-section">Kelas</FieldLabel>
          <Input
            id="class-section"
            required
            placeholder="A"
            value={classSection}
            onChange={(event) => setClassSection(event.target.value)}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="angkatan">Angkatan</FieldLabel>
          <FieldDescription>Tahun mahasiswa masuk, 2015–2035.</FieldDescription>
          <Input
            id="angkatan"
            required
            inputMode="numeric"
            min={2015}
            max={2035}
            placeholder="2024"
            value={angkatan}
            onChange={(event) => setAngkatan(event.target.value)}
          />
        </Field>
        {previewing ? (
          <p className="text-sm text-muted-foreground">Membaca kolom nilai…</p>
        ) : null}
        <Field>
          <FieldLabel>Bobot Sub-CPMK ke CPMK</FieldLabel>
          <FieldDescription>
            Isi bobot tiap komponen untuk impor ini. Jumlah bobot komponen pada satu Sub-CPMK
            menjadi bobot Sub-CPMK ke CPMK.
          </FieldDescription>
        </Field>
        {columns.length === 0 && !previewing ? (
          <p className="text-sm text-muted-foreground">
            Pilih berkas Excel dulu. Kolom bobot muncul dari komponen di lembar Nilai Mahasiswa.
          </p>
        ) : null}
        {columns.map((column) => (
          <Field key={column.simkur_code}>
            <FieldLabel htmlFor={`weight-${column.simkur_code}`}>
              Bobot {column.label?.split("\n")[0] || column.simkur_code}
            </FieldLabel>
            <Input
              id={`weight-${column.simkur_code}`}
              required
              inputMode="decimal"
              min={0}
              step="any"
              value={weights[column.simkur_code] ?? ""}
              onChange={(event) =>
                setWeights((current) => ({
                  ...current,
                  [column.simkur_code]: event.target.value,
                }))
              }
            />
          </Field>
        ))}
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
        <Button type="submit" disabled={pending || previewing || !file || !weightsReady || !yearOk}>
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
        className="max-h-[85vh] overflow-y-auto sm:max-w-lg"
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
