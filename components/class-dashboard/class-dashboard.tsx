"use client"

import { useState } from "react"
import Link from "next/link"
import { Upload } from "lucide-react"

import { DashboardFilters } from "@/components/dashboard/dashboard-filters"
import { matchesClassStudent } from "@/lib/dashboard-search"
import { normalizeSearch } from "@/lib/filter-values"
import { KpiCards } from "@/components/class-dashboard/kpi-cards"
import { ScoreCharts } from "@/components/class-dashboard/score-charts"
import { StudentTable } from "@/components/class-dashboard/student-table"
import { SectionCard } from "@/components/dashboard/section-card"
import { StatusBadge } from "@/components/dashboard/StatusBadge"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty"
import { Skeleton } from "@/components/ui/skeleton"
import { useApi } from "@/hooks/use-api"
import { useFilters } from "@/hooks/use-filters"
import { useSession } from "@/hooks/use-session"
import type { ClassSheet, FiltersRead } from "@/lib/types"

export function ClassDashboard({ catalog }: { catalog: ReturnType<typeof useApi<FiltersRead>> }) {
  const { params: filters } = useFilters()
  const { user } = useSession()
  const course = filters.get("k_course") || catalog.data?.latest_course || catalog.data?.courses[0] || ""
  const semester = filters.get("k_semester")
  const classSection = filters.get("k_class")
  const params = new URLSearchParams({ course_code: course })
  if (semester) params.set("semester", semester)
  if (classSection) params.set("class_section", classSection)
  const sheet = useApi<ClassSheet>(
    course ? `/api/v1/aggregates/class-sheet?${params}` : null
  )
  const query = normalizeSearch(filters.get("k_q") ?? "")
  const attention = filters.get("k_view") === "outlier"
  const [nim, setNim] = useState<string | null>(null)
  const data = sheet.data
  const rows = data?.students.filter((student) => matchesClassStudent(student, query, attention)) ?? []
  const showStudents = rows.length > 0 || (!query && !attention)
  const student = data?.students.find((row) => row.nim === nim) ?? null
  const noImport = catalog.data && !catalog.data.courses.length
  const failed =
    catalog.error ??
    (sheet.error && !sheet.error.includes("404") ? sheet.error : null)

  return (
    <div className="flex flex-col gap-4 md:gap-6">
      <DashboardFilters tab="kelas" catalog={catalog.data} pending={catalog.loading || sheet.loading}
        resultCount={failed || (!data && !catalog.data) ? undefined : { shown: rows.length, total: data?.students.length, noun: "mahasiswa" }} />
      {failed ? (
        <Alert variant="destructive">
          <AlertTitle>Gagal memuat</AlertTitle>
          <AlertDescription className="flex flex-col items-start gap-2">
            {failed}
            <Button size="sm" variant="outline" onClick={catalog.error ? catalog.retry : sheet.retry}>
              Coba lagi
            </Button>
          </AlertDescription>
        </Alert>
      ) : null}
      {sheet.loading || catalog.loading ? (
        <Skeleton className="h-64 w-full" />
      ) : null}
      {noImport || (!sheet.loading && !data && !failed && course) ? (
        <Empty className="border">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Upload />
            </EmptyMedia>
            <EmptyTitle>Belum ada data kelas</EmptyTitle>
            <EmptyDescription>
              Belum ada batch impor untuk filter ini. Impor nilai Sim Kurikulum
              dulu.
            </EmptyDescription>
          </EmptyHeader>
          {user?.role === "admin" ? (
            <EmptyContent>
              <Button asChild size="sm">
                <Link href="/import">Buka Impor</Link>
              </Button>
            </EmptyContent>
          ) : null}
        </Empty>
      ) : null}
      {data ? (
        <>
          <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            <span className="font-medium text-foreground">
              {data.meta.nama_mk} ({data.meta.kode_mk})
            </span>
            <Badge variant="outline">Kelas {data.meta.kelas}</Badge>
            <Badge variant="outline">{data.meta.semester}</Badge>
            {data.meta.mapping_status === "ESTIMASI" ? (
              <StatusBadge status="ESTIMASI" />
            ) : null}
            <span>
              Sumber: batch impor {data.meta.batch_id?.slice(0, 8)}
              {data.meta.imported_at
                ? ` · ${new Date(data.meta.imported_at).toLocaleString("id-ID")}`
                : ""}
            </span>
          </div>
          <KpiCards kpis={data.kpis} />
          <ScoreCharts sheet={data} student={student} showStudentsLink={showStudents} />
          {showStudents && (
            <div id="mahasiswa-kelas" className="scroll-mt-16">
              <SectionCard title="Mahasiswa kelas">
                <StudentTable sheet={data} rows={rows} selectedNim={nim} onSelect={setNim} />
              </SectionCard>
            </div>
          )}
        </>
      ) : null}
    </div>
  )
}
