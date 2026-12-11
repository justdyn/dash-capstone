"use client"

import { Download } from "lucide-react"
import Link from "next/link"
import { useState } from "react"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import { DashboardFilters } from "@/components/dashboard/dashboard-filters"
import { normalizeSearch } from "@/lib/filter-values"
import { StatusBadge } from "@/components/dashboard/StatusBadge"
import { useOfficialSettings } from "@/components/dashboard/threshold-settings"
import { Button } from "@/components/ui/button"
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { useApi } from "@/hooks/use-api"
import { useFilters } from "@/hooks/use-filters"
import { useSession } from "@/hooks/use-session"
import { apiSend, downloadBlob } from "@/lib/api"
import type { CourseMeta, CplMapResp } from "@/lib/types"

const SEMESTERS = ["1", "2", "3", "4", "5", "6", "7", "8"]

export function CplMap() {
  const map = useApi<CplMapResp>("/api/v1/curriculum/cpl-map")
  const { user } = useSession()
  const { params } = useFilters()
  const { refreshOfficialData } = useOfficialSettings()
  const [error, setError] = useState<string | null>(null)

  async function download(format: "xlsx" | "csv") {
    setError(null)
    try {
      await downloadBlob(`/api/v1/curriculum/cpl-map/export?format=${format}`)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal mengunduh")
    }
  }

  function toolbar(resultCount?: { shown: number; total: number; noun: string }) {
    return <DashboardFilters tab="peta" catalog={null} pending={map.loading} resultCount={resultCount} />
  }

  if (map.error) {
    return (
      <div className="flex flex-col gap-4">{toolbar()}<Alert variant="destructive">
        <AlertTitle>Gagal memuat</AlertTitle>
        <AlertDescription className="flex flex-col items-start gap-2">
          {map.error}
          <Button type="button" variant="outline" size="sm" onClick={map.retry}>
            Coba lagi
          </Button>
        </AlertDescription>
      </Alert></div>
    )
  }
  if (!map.data) return <div className="flex flex-col gap-4">{toolbar()}<Skeleton className="h-40 w-full" /></div>
  const data = map.data
  const query = normalizeSearch(params.get("p_q") ?? "").toLocaleLowerCase("id-ID")
  const status = params.get("p_status")
  const unset = ["1", "true"].includes(params.get("p_unset") ?? "")
  const includesQuery = (value: string) => value.toLocaleLowerCase("id-ID").includes(query)
  const statusCourses = data.courses.filter((course) => !status || status === course.mapping_status)
  const eligible = new Set(statusCourses.filter((course) => !unset || course.semester_ke === null).map((course) => course.code))
  const matchingCourses = (codes: string[], rowMatches: boolean) => codes.filter((code) =>
    eligible.has(code) && (rowMatches || codeMatches.has(code))
  )
  const codeMatches = new Set(statusCourses.filter((course) => includesQuery(`${course.code} ${course.name ?? ""}`)).map((course) => course.code))
  const estimated = new Set(statusCourses.filter((course) => course.mapping_status === "ESTIMASI").map((course) => course.code))
  const visibleCodes = new Set(codeMatches)
  const rows = data.rows.flatMap((row) => {
    const rowMatches = includesQuery(`${row.cpl_code} ${row.cpl_title ?? ""} ${row.cpmk_code} ${row.cpmk_title ?? ""}`)
    const semesters = Object.fromEntries(SEMESTERS.map((key) => [key, matchingCourses(row.semesters[key] ?? [], rowMatches)]))
    const unassigned = matchingCourses(row.unassigned, rowMatches)
    const codes = [...Object.values(semesters).flat(), ...unassigned]
    if (!codes.length) return []
    codes.forEach((code) => visibleCodes.add(code))
    return [{ ...row, semesters, unassigned, estimasi: codes.some((code) => estimated.has(code)) || Boolean(row.cpmk_title?.startsWith("[DEMO]")) }]
  })
  const courses = statusCourses.filter((course) => eligible.has(course.code) && visibleCodes.has(course.code))
  const filtered = Boolean(query || status || unset)

  return (
    <div className="flex flex-col gap-4">
      {toolbar({ shown: rows.length, total: data.rows.length, noun: "baris pemetaan" })}
      <Card>
        <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-2">
          <div className="flex flex-col gap-1">
            <CardTitle>Peta Pemenuhan CPL (LKPS 2.0 Tabel 2.B.3)</CardTitle>
            <CardDescription>
              Tabel pemetaan CPL–CPMK–mata kuliah per semester, bukan tabel persentase. {data.note}
            </CardDescription>
          </div>
          <CardAction className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => download("xlsx")}>
              <Download data-icon="inline-start" />
              Unduh xlsx
            </Button>
            <Button type="button" variant="outline" size="sm" onClick={() => download("csv")}>
              <Download data-icon="inline-start" />
              Unduh csv
            </Button>
          </CardAction>
        </CardHeader>
        <CardContent className="flex flex-col gap-2">
          {error ? <p className="text-sm text-destructive">{error}</p> : null}
          {rows.length ? (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    {data.headers.map((h) => (
                      <TableHead key={h} className="whitespace-nowrap">
                        {h}
                      </TableHead>
                    ))}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((row) => (
                    <TableRow key={`${row.cpl_code}-${row.cpmk_code}`}>
                      <TableCell className="font-mono" title={row.cpl_title ?? undefined}>
                        {row.cpl_code}
                      </TableCell>
                      <TableCell title={row.cpmk_title ?? undefined}>
                        <span className="font-mono">{row.cpmk_code}</span>
                        {row.estimasi ? (
                          <span className="ms-1"><StatusBadge status="ESTIMASI" /></span>
                        ) : null}
                      </TableCell>
                      {SEMESTERS.map((n) => (
                        <TableCell key={n} className="font-mono text-xs">
                          {row.semesters[n]?.join(", ")}
                        </TableCell>
                      ))}
                      <TableCell className="font-mono text-xs">{row.unassigned.join(", ")}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          ) : !filtered ? (
            <Empty>
              <EmptyHeader>
                <EmptyTitle>Belum ada pemetaan</EmptyTitle>
                <EmptyDescription>Impor pemetaan CPL–CPMK mata kuliah untuk mengisi peta pemenuhan CPL.</EmptyDescription>
              </EmptyHeader>
              {user?.role === "admin" && <Button asChild size="sm"><Link href="/mapping">Impor pemetaan</Link></Button>}
            </Empty>
          ) : null}
        </CardContent>
      </Card>
      {courses.length > 0 && <CourseMetaForm courses={courses} editable={user?.role === "admin"} onSaved={() => {
        map.retry()
        refreshOfficialData()
      }} />}
    </div>
  )
}

function CourseMetaForm({ courses, editable, onSaved }: { courses: CourseMeta[]; editable: boolean; onSaved: () => void }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Status pemetaan mata kuliah</CardTitle>
        <CardDescription>
          Semester (1–8) menentukan kolom di Tabel 2.B.3. SKS menjadi bobot CPL tingkat prodi.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Mata kuliah</TableHead>
              <TableHead>Semester</TableHead>
              <TableHead>SKS</TableHead>
              <TableHead>Status pemetaan</TableHead>
              {editable && <TableHead>Tindakan</TableHead>}
            </TableRow>
          </TableHeader>
          <TableBody>
            {courses.map((course) => (
              <CourseMetaRow key={course.code} course={course} editable={editable} onSaved={onSaved} />
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  )
}

function CourseMetaRow({ course, editable, onSaved }: { course: CourseMeta; editable: boolean; onSaved: () => void }) {
  const [semester, setSemester] = useState(course.semester_ke?.toString() ?? "")
  const [sks, setSks] = useState(course.sks?.toString() ?? "")
  const [state, setState] = useState<"idle" | "saving" | "error">("idle")
  const [message, setMessage] = useState("")
  const [confirm, setConfirm] = useState(false)
  const nextStatus = course.mapping_status === "RESMI" ? "ESTIMASI" : "RESMI"
  const nextLabel = nextStatus === "RESMI" ? "Tandai RESMI" : "Kembalikan ke ESTIMASI"

  async function save(approval?: "RESMI" | "ESTIMASI") {
    setState("saving")
    setMessage("")
    try {
      await apiSend("PATCH", `/api/v1/curriculum/courses/${encodeURIComponent(course.code)}`, approval ? { mapping_status: approval } : {
        semester_ke: semester ? Number(semester) : null,
        sks: sks ? Number(sks) : null,
      })
      setState("idle")
      setConfirm(false)
      onSaved()
    } catch (err) {
      setState("error")
      setMessage(err instanceof Error ? err.message : "Gagal menyimpan")
    }
  }

  return (
    <TableRow>
      <TableCell>
        <span className="font-mono">{course.code}</span> {course.name}
      </TableCell>
      <TableCell>
        {editable ? <Input
          aria-label={`Semester ${course.code}`}
          type="number"
          min={1}
          max={8}
          value={semester}
          onChange={(e) => setSemester(e.target.value)}
          className="w-20"
        /> : semester || "—"}
      </TableCell>
      <TableCell>
        {editable ? <Input
          aria-label={`SKS ${course.code}`}
          type="number"
          min={1}
          max={24}
          value={sks}
          onChange={(e) => setSks(e.target.value)}
          className="w-20"
        /> : sks || "—"}
      </TableCell>
      <TableCell>
        <StatusBadge status={course.mapping_status} />
      </TableCell>
      {editable && <TableCell>
        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" size="sm" variant="outline" disabled={state === "saving"} onClick={() => void save()}>
            Simpan
          </Button>
          <AlertDialog open={confirm} onOpenChange={(open) => {
            if (state === "saving") return
            if (open) setMessage("")
            setConfirm(open)
          }}>
            <AlertDialogTrigger asChild><Button type="button" size="sm" variant="outline">{nextLabel}</Button></AlertDialogTrigger>
            <AlertDialogContent className="max-h-[90dvh] overflow-y-auto overscroll-contain motion-reduce:animate-none">
              <AlertDialogHeader>
                <AlertDialogTitle>{nextLabel} – {course.code}</AlertDialogTitle>
                <AlertDialogDescription>
                  {nextStatus === "RESMI"
                    ? "Saya menyatakan pemetaan CPMK→CPL mata kuliah ini sesuai dokumen RPS/OBE resmi prodi."
                    : "Dasbor akan menampilkan peringatan ESTIMASI untuk pengukuran yang menggunakan pemetaan ini."}
                </AlertDialogDescription>
              </AlertDialogHeader>
              {message && <p role="alert" className="text-sm text-destructive">{message}</p>}
              <AlertDialogFooter>
                <AlertDialogCancel disabled={state === "saving"}>Batal</AlertDialogCancel>
                <AlertDialogAction disabled={state === "saving"} onClick={(event) => {
                  event.preventDefault()
                  void save(nextStatus)
                }}>{state === "saving" ? "Menyimpan…" : nextLabel}</AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
          {state === "error" && !confirm && <span role="alert" className="text-xs text-destructive">{message}</span>}
        </div>
      </TableCell>}
    </TableRow>
  )
}
