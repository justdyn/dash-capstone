"use client"

import * as React from "react"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { getToken, importSimkur, ImportValidationError, previewSimkur } from "@/lib/api"
import type {
  ImportBatch,
  ImportComponentPreview,
  ImportErrorItem,
  ImportPreview,
  ImportResult,
} from "@/lib/types"

const WEIGHT_TARGET = 100
const WEIGHT_TOLERANCE = 0.01

/** Row-2 label is `Minggu x-y\n<bobot>\n<nama>`; older/other exports may omit parts. */
function splitLabel(label: string | null, code: string): { weeks: string; name: string } {
  if (!label) return { weeks: "", name: code }
  const lines = label
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
  const text = lines.filter((line) => !/^\d+(?:[.,]\d+)?$/.test(line))
  if (text.length >= 2) return { weeks: text[0], name: text.slice(1).join(" ") }
  return { weeks: "", name: text[0] ?? code }
}

function formatNumber(value: number): string {
  return value.toLocaleString("id-ID", { maximumFractionDigits: 2 })
}

/** Backend messages are English; show the common ones in Indonesian. */
function warningText(item: ImportErrorItem): string {
  const sum = item.message.match(/^Header weights sum to ([\d.]+), not ([\d.]+)$/)
  if (sum) {
    return `Total bobot di header berkas ${formatNumber(Number(sum[1]))}%, bukan ${sum[2]}%.`
  }
  if (item.message.startsWith("No weight in the header label")) {
    return `Komponen ${item.column}: tidak ada bobot di header, isi manual.`
  }
  if (item.message.startsWith("Row skipped")) {
    return `Baris ${item.row} dilewati: tidak ada NIM dan nilai (baris ringkasan).`
  }
  return item.message
}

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
  onSaved: (result: ImportResult) => void
}) {
  const [file, setFile] = React.useState<File | null>(null)
  const [semester, setSemester] = React.useState(batch?.semester ?? "")
  const [courseCode, setCourseCode] = React.useState(batch?.course_code ?? "")
  const [courseName, setCourseName] = React.useState("")
  const [classSection, setClassSection] = React.useState(batch?.class_section ?? "")
  const [angkatan, setAngkatan] = React.useState(batch?.angkatan ? String(batch.angkatan) : "")
  const [preview, setPreview] = React.useState<ImportPreview | null>(null)
  const [weights, setWeights] = React.useState<Record<string, string>>({})
  const [pending, setPending] = React.useState(false)
  const [previewing, setPreviewing] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const [errors, setErrors] = React.useState<ImportErrorItem[]>([])

  const columns: ImportComponentPreview[] = React.useMemo(
    () => preview?.components ?? [],
    [preview]
  )
  const year = Number(angkatan)
  const yearOk = Number.isInteger(year) && year >= 2015 && year <= 2035
  const weightOk = (code: string) => {
    const raw = weights[code]?.trim() ?? ""
    const value = Number(raw)
    return raw !== "" && Number.isFinite(value) && value > 0
  }
  const badWeights = columns.filter((column) => !weightOk(column.simkur_code))
  const weightsReady = columns.length > 0 && badWeights.length === 0
  const weightSum = columns.reduce(
    (total, column) => total + (Number(weights[column.simkur_code]) || 0),
    0
  )
  const weightSumOk = Math.abs(weightSum - WEIGHT_TARGET) <= WEIGHT_TOLERANCE

  // Why the Impor button is disabled, in the order a user fills the form.
  const blockers: string[] = []
  if (!file) blockers.push("Pilih berkas Excel.")
  else if (previewing) blockers.push("Sedang membaca berkas…")
  else if (!preview) blockers.push("Berkas belum terbaca. Periksa pesan kesalahan di atas.")
  if (preview && badWeights.length) {
    const names = badWeights
      .slice(0, 3)
      .map((column) => splitLabel(column.label, column.simkur_code).name)
      .join(", ")
    blockers.push(
      `${badWeights.length} bobot komponen kosong atau bukan angka > 0: ${names}${
        badWeights.length > 3 ? ", …" : ""
      }.`
    )
  }
  if (!yearOk) blockers.push("Isi angkatan 2015–2035 (contoh 2024).")

  async function onFile(next: File | null) {
    setFile(next)
    setPreview(null)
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
      const nextPreview = await previewSimkur(token, next)
      setPreview(nextPreview)
      setWeights(weightMap(nextPreview.components))
      if (!batch) {
        if (nextPreview.course_code) setCourseCode((v) => v || nextPreview.course_code || "")
        if (nextPreview.course_name) setCourseName((v) => v || nextPreview.course_name || "")
        if (nextPreview.class_section) {
          setClassSection((v) => v || nextPreview.class_section || "")
        }
      }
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
      const result = await importSimkur(
        token,
        file,
        semester,
        courseCode,
        classSection,
        courseName,
        year,
        numeric
      )
      onSaved(result)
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
        {preview ? (
          <div className="flex flex-col gap-3 rounded-lg border p-3">
            <div className="flex flex-col gap-0.5">
              <p className="text-sm font-medium">Kolom terdeteksi</p>
              <p className="text-xs text-muted-foreground">
                Dibaca dari baris 1–3 lembar Nilai Mahasiswa, bukan dari template tetap. Data mulai dari baris 4.
              </p>
            </div>
            <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
              <dt className="text-muted-foreground">Mata kuliah</dt>
              <dd className="truncate">
                {[preview.course_code, preview.course_name].filter(Boolean).join(" · ") || "—"}
              </dd>
              <dt className="text-muted-foreground">Kelas</dt>
              <dd>{preview.class_section || "—"}</dd>
              <dt className="text-muted-foreground">Mahasiswa</dt>
              <dd className="tabular-nums">{preview.student_count}</dd>
              <dt className="text-muted-foreground">Komponen</dt>
              <dd className="tabular-nums">{columns.length}</dd>
              <dt className="text-muted-foreground">Total bobot di berkas</dt>
              <dd className="tabular-nums">
                {preview.weight_sum == null ? "—" : `${formatNumber(preview.weight_sum)}%`}
              </dd>
            </dl>
            {preview.categories.length ? (
              <div className="flex flex-wrap gap-1.5">
                {preview.categories.map((category) => (
                  <Badge key={category.name} variant="secondary">
                    {category.name} {formatNumber(category.percent)}%
                  </Badge>
                ))}
              </div>
            ) : null}
          </div>
        ) : null}
        {preview?.warnings.length ? (
          <Alert>
            <AlertTitle>{preview.warnings.length} catatan dari berkas</AlertTitle>
            <AlertDescription>
              <ul className="ml-4 list-disc">
                {preview.warnings.slice(0, 10).map((item, index) => (
                  <li key={index}>{warningText(item)}</li>
                ))}
              </ul>
            </AlertDescription>
          </Alert>
        ) : null}
        <Field>
          <FieldLabel>Bobot komponen</FieldLabel>
          <FieldDescription>
            Bobot usulan diambil dari header berkas dan boleh diubah. Jumlah bobot komponen pada
            satu Sub-CPMK menjadi bobot Sub-CPMK ke CPMK.
          </FieldDescription>
        </Field>
        {columns.length === 0 && !previewing ? (
          <p className="text-sm text-muted-foreground">
            Pilih berkas Excel dulu. Kolom bobot muncul dari komponen di lembar Nilai Mahasiswa.
          </p>
        ) : null}
        {columns.length ? (
          <div className="rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-10">#</TableHead>
                  <TableHead>Komponen</TableHead>
                  <TableHead className="w-28 text-right">Bobot (%)</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {columns.map((column, index) => {
                  const { weeks, name } = splitLabel(column.label, column.simkur_code)
                  return (
                    <TableRow key={column.simkur_code}>
                      <TableCell className="align-top tabular-nums text-muted-foreground">
                        {index + 1}
                      </TableCell>
                      <TableCell className="whitespace-normal">
                        <label htmlFor={`weight-${column.simkur_code}`} className="text-sm">
                          {name}
                        </label>
                        <p className="text-xs text-muted-foreground">
                          {[weeks, `ID ${column.simkur_code}`].filter(Boolean).join(" · ")}
                        </p>
                      </TableCell>
                      <TableCell className="text-right">
                        <Input
                          id={`weight-${column.simkur_code}`}
                          required
                          aria-invalid={!weightOk(column.simkur_code)}
                          inputMode="decimal"
                          className="h-8 text-right tabular-nums"
                          value={weights[column.simkur_code] ?? ""}
                          onChange={(event) =>
                            setWeights((current) => ({
                              ...current,
                              [column.simkur_code]: event.target.value.replace(",", "."),
                            }))
                          }
                        />
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
            <div className="flex items-center justify-between gap-2 border-t px-3 py-2 text-sm">
              <span className="text-muted-foreground">Total bobot</span>
              <Badge variant={weightSumOk ? "secondary" : "destructive"} className="tabular-nums">
                {formatNumber(weightSum)}%
              </Badge>
            </div>
          </div>
        ) : null}
        {columns.length && !weightSumOk ? (
          <p className="text-sm text-muted-foreground">
            Total bobot bukan 100%. Bobot dipakai relatif, jadi impor tetap bisa jalan, tapi periksa
            lagi bila ini tidak disengaja.
          </p>
        ) : null}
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
      {blockers.length && !pending ? (
        <div className="mb-3 rounded-lg border border-dashed p-3 text-sm text-muted-foreground">
          <p className="font-medium text-foreground">Tombol Impor aktif setelah:</p>
          <ul className="ml-4 list-disc">
            {blockers.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
      ) : null}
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
  onSaved: (result: ImportResult) => void
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="max-h-[85vh] overflow-y-auto sm:max-w-2xl"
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
