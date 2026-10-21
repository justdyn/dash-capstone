"use client"

import { useState, type FormEvent } from "react"
import { fetchCourseCplSummary, getToken } from "@/lib/api"
import { courseSummaryToCsv } from "@/lib/cpl-csv"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Spinner } from "@/components/ui/spinner"

export default function ExportPage() {
  const [code, setCode] = useState("")
  const [semester, setSemester] = useState("")
  const [angkatan, setAngkatan] = useState("")
  const [error, setError] = useState("")
  const [downloading, setDownloading] = useState(false)

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError("")
    const token = getToken()
    if (!token) {
      setError("Tidak terautentikasi.")
      return
    }
    if (!code.trim()) {
      setError("Kode mata kuliah wajib diisi.")
      return
    }
    setDownloading(true)
    try {
      const summary = await fetchCourseCplSummary(
        token,
        code.trim(),
        semester.trim() || undefined,
        angkatan.trim() ? parseInt(angkatan.trim()) : undefined,
        false
      )
      const csv = courseSummaryToCsv(summary, new Date().toISOString())
      const filename = `${summary.course_code}-${summary.semester || "latest"}-cpl.csv`
      const blob = new Blob([csv], { type: "text/csv;charset=utf-8" })
      const url = URL.createObjectURL(blob)
      const a = document.createElement("a")
      a.href = url
      a.download = filename
      document.body.appendChild(a)
      a.click()
      a.remove()
      URL.revokeObjectURL(url)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal mengambil ringkasan CPL.")
    } finally {
      setDownloading(false)
    }
  }

  return (
    <div className="@container/main flex flex-col gap-4 md:gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">Ekspor</h1>
        <p className="text-sm text-muted-foreground">
          Unduh bukti pengukuran CPL untuk lampiran LED atau Pemenuhan CPL. Bukan isian otomatis tabel LKPS.
        </p>
      </div>
      {error ? (
        <Alert variant="destructive">
          <AlertTitle>Gagal mengunduh</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}
      <Card className="max-w-md">
        <CardHeader>
          <CardTitle>Berkas CSV</CardTitle>
          <CardDescription>Kode mata kuliah wajib. Semester dan angkatan opsional.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit}>
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor="course-code">Kode mata kuliah</FieldLabel>
                <Input
                  id="course-code"
                  required
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="semester">Semester</FieldLabel>
                <Input
                  id="semester"
                  value={semester}
                  onChange={(e) => setSemester(e.target.value)}
                  placeholder="(opsional)"
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="angkatan">Angkatan</FieldLabel>
                <Input
                  id="angkatan"
                  value={angkatan}
                  onChange={(e) => setAngkatan(e.target.value)}
                  placeholder="(opsional)"
                />
              </Field>
              <Button type="submit" disabled={downloading}>
                {downloading ? <Spinner data-icon="inline-start" /> : null}
                {downloading ? "Mengunduh…" : "Unduh CSV"}
              </Button>
            </FieldGroup>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}
