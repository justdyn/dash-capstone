"use client"

import { useState, type FormEvent } from "react"
import { downloadBlob, getToken } from "@/lib/api"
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
  const [format, setFormat] = useState("csv")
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
      await downloadBlob("/api/v1/exports", {
        format,
        course_code: code.trim(),
        semesters: semester.trim() ? [semester.trim()] : [],
      })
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
          <CardTitle>Berkas bukti CPL</CardTitle>
          <CardDescription>
            Berkas bukti pengukuran untuk mata kuliah dan semester yang dipilih.
          </CardDescription>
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
                <FieldLabel htmlFor="format">Format</FieldLabel>
                <select
                  id="format"
                  className="h-10 rounded-md border border-input bg-background px-3 text-sm"
                  value={format}
                  onChange={(e) => setFormat(e.target.value)}
                >
                  <option value="csv">CSV</option>
                  <option value="xlsx">XLSX</option>
                </select>
              </Field>
              <Button type="submit" disabled={downloading}>
                {downloading ? <Spinner data-icon="inline-start" /> : null}
                {downloading ? "Mengunduh…" : "Unduh"}
              </Button>
            </FieldGroup>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}
