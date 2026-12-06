"use client"

import { useState, type FormEvent } from "react"
import { ChevronsUpDown } from "lucide-react"
import { useApi } from "@/hooks/use-api"
import { downloadBlob, getToken } from "@/lib/api"
import type { MetricsResp } from "@/lib/types"
import { Checkbox } from "@/components/ui/checkbox"
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Spinner } from "@/components/ui/spinner"

type ImportedCourse = { code: string; name: string | null; semesters: string[] }

function courseLabel(course: ImportedCourse) {
  return `${course.code} — ${course.name?.trim() || "Nama belum tersedia"}`
}

export default function ExportPage() {
  const courses = useApi<ImportedCourse[]>("/api/v1/courses")
  const [code, setCode] = useState("")
  const [semester, setSemester] = useState("")
  const [format, setFormat] = useState("csv")
  const [courseOpen, setCourseOpen] = useState(false)
  const [cplCodes, setCplCodes] = useState<string[]>([])
  const [scopeRevision, setScopeRevision] = useState(0)
  const [error, setError] = useState("")
  const [downloading, setDownloading] = useState(false)

  const course = courses.data?.find((item) => item.code === code)
  const scope = new URLSearchParams({ course_code: code })
  if (semester) scope.set("semester", semester)
  const metrics = useApi<MetricsResp>(code ? `/api/v1/aggregates/metrics?${scope}` : null, scopeRevision)
  const options = metrics.data?.units.filter((unit) => unit.level === "cpl" && unit.n > 0) ?? []

  function changeScope(nextCode: string, nextSemester: string) {
    if (nextCode === code && nextSemester === semester) return
    setCode(nextCode)
    setSemester(nextSemester)
    setCplCodes([])
    setError("")
    setScopeRevision((revision) => revision + 1)
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (!course || downloading) return
    setError("")
    const token = getToken()
    if (!token) {
      setError("Tidak terautentikasi.")
      return
    }
    setDownloading(true)
    try {
      await downloadBlob("/api/v1/exports", {
        format,
        course_code: code,
        semesters: semester ? [semester] : [],
        cpl_codes: cplCodes,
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
                <FieldLabel id="course-label" htmlFor="course-code">Mata kuliah</FieldLabel>
                <Popover open={courseOpen} onOpenChange={setCourseOpen}>
                  <PopoverTrigger asChild>
                    <Button id="course-code" type="button" variant="outline" disabled={courses.loading || Boolean(courses.error)}
                      aria-labelledby="course-label course-value" className="h-auto min-h-8 w-full justify-between whitespace-normal font-normal">
                      <span id="course-value" className="min-w-0 flex-1 text-start wrap-break-word">
                        {course ? courseLabel(course) : "Pilih mata kuliah"}
                      </span>
                      <ChevronsUpDown data-icon="inline-end" aria-hidden />
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent align="start" aria-labelledby="course-label" className="w-(--radix-popover-trigger-width) max-w-(--radix-popover-content-available-width) p-0 motion-reduce:animate-none">
                    <Command>
                      <CommandInput autoFocus placeholder="Cari kode atau nama mata kuliah…" aria-label="Cari kode atau nama mata kuliah" className="text-base sm:text-sm" />
                      <CommandList className="overscroll-contain">
                        <CommandEmpty className="text-muted-foreground">Mata kuliah tidak ditemukan.</CommandEmpty>
                        <CommandGroup>
                          {courses.data?.map((item) => (
                            <CommandItem key={item.code} value={item.code} keywords={[item.name ?? ""]} data-checked={item.code === code}
                              onSelect={() => {
                                if (item.code !== code) changeScope(item.code, "")
                                setCourseOpen(false)
                              }}>
                              <span className="min-w-0 flex-1 wrap-break-word">{courseLabel(item)}</span>
                            </CommandItem>
                          ))}
                        </CommandGroup>
                      </CommandList>
                    </Command>
                  </PopoverContent>
                </Popover>
                <div role="status" className="text-sm text-muted-foreground empty:sr-only">
                  {courses.loading ? <span className="flex items-center gap-2"><Spinner aria-hidden /> Memuat daftar mata kuliah…</span> : null}
                  {courses.data?.length === 0 ? "Belum ada data impor mata kuliah." : null}
                </div>
                {courses.error ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <p role="alert" className="text-sm text-destructive">Daftar mata kuliah gagal dimuat.</p>
                    <Button type="button" variant="outline" size="sm" onClick={courses.retry}>Muat ulang daftar mata kuliah</Button>
                  </div>
                ) : null}
              </Field>
              <Field>
                <FieldLabel htmlFor="semester">Semester</FieldLabel>
                <Select value={semester ? `semester:${semester}` : "all"} disabled={!course}
                  onValueChange={(value) => changeScope(code, value === "all" ? "" : value.slice("semester:".length))}>
                  <SelectTrigger id="semester" className="w-full"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Semua semester</SelectItem>
                    {course?.semesters.map((term) => (
                      <SelectItem key={term} value={`semester:${term}`}>{term}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <Field>
                <FieldLabel id="cpl-label" htmlFor="cpl-codes">Kode CPL</FieldLabel>
                <Popover key={scopeRevision}>
                  <PopoverTrigger asChild>
                    <Button id="cpl-codes" type="button" variant="outline" disabled={!course || options.length === 0}
                      aria-labelledby="cpl-label cpl-value" aria-describedby="cpl-help" className="h-auto min-h-8 w-full justify-between whitespace-normal font-normal">
                      <span id="cpl-value" className="min-w-0 flex-1 text-start wrap-break-word">{cplCodes.length ? cplCodes.join(", ") : "Semua CPL (opsional)"}</span>
                      <ChevronsUpDown data-icon="inline-end" aria-hidden />
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent align="start" aria-labelledby="cpl-label" className="w-(--radix-popover-trigger-width) max-w-(--radix-popover-content-available-width) p-0 motion-reduce:animate-none">
                    <Command>
                      <CommandInput autoFocus placeholder="Cari kode CPL" aria-label="Cari kode CPL" className="text-base sm:text-sm" />
                      <CommandList className="overscroll-contain">
                        <CommandEmpty className="text-muted-foreground">CPL tidak ditemukan.</CommandEmpty>
                        <CommandGroup>
                          {options.map((u) => (
                            <CommandItem key={u.code} value={u.code} keywords={[u.title]}
                              aria-label={`${u.code} — ${u.title}${cplCodes.includes(u.code) ? ", dipilih" : ", belum dipilih"}`}
                              onSelect={() => setCplCodes((c) => c.includes(u.code) ? c.filter((x) => x !== u.code) : [...c, u.code])}>
                              <Checkbox checked={cplCodes.includes(u.code)} tabIndex={-1} aria-hidden className="pointer-events-none" />
                              <span className="min-w-0 flex-1 wrap-break-word">{u.code} — {u.title}</span>
                            </CommandItem>
                          ))}
                        </CommandGroup>
                      </CommandList>
                    </Command>
                  </PopoverContent>
                </Popover>
                <FieldDescription id="cpl-help">Kosongkan untuk mengekspor semua CPL yang terukur pada mata kuliah ini.</FieldDescription>
                <div role="status" className="text-sm text-muted-foreground empty:sr-only">
                  {metrics.loading ? <span className="flex items-center gap-2"><Spinner aria-hidden /> Memuat daftar CPL…</span> : null}
                  {metrics.data && options.length === 0 ? "Belum ada CPL terukur pada cakupan ini." : null}
                </div>
                {metrics.error ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <p role="alert" className="text-sm text-destructive">Daftar CPL gagal dimuat.</p>
                    <Button type="button" variant="outline" size="sm" onClick={metrics.retry}>Muat ulang daftar CPL</Button>
                  </div>
                ) : null}
              </Field>
              <Field>
                <FieldLabel htmlFor="format">Format</FieldLabel>
                <Select value={format} onValueChange={setFormat}>
                  <SelectTrigger id="format" className="w-full"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="csv">CSV</SelectItem>
                    <SelectItem value="xlsx">XLSX</SelectItem>
                  </SelectContent>
                </Select>
              </Field>
              <Button type="submit" disabled={!course || downloading}>
                {downloading ? <Spinner data-icon="inline-start" aria-hidden /> : null}
                {downloading ? "Mengunduh…" : "Unduh"}
              </Button>
            </FieldGroup>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}
