"use client"

import * as React from "react"
import { useParams, useSearchParams } from "next/navigation"

import {
  fetchStudentCplBreakdown,
  fetchStudentPortfolio,
  getToken,
} from "@/lib/api"
import type { StudentCplBreakdown, StudentCplItem } from "@/lib/types"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty"
import { Spinner } from "@/components/ui/spinner"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import { ArrowLeftIcon, GraduationCapIcon, BookOpenIcon } from "lucide-react"
import Link from "next/link"

function StudentCourseBreakdown({ data }: { data: StudentCplBreakdown }) {
  const hasCpls = data.cpls.length > 0
  const hasCpmks = data.cpmks.length > 0
  const showStatus = data.threshold_percent != null

  if (!hasCpls && !hasCpmks) {
    return (
      <Empty className="border">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <GraduationCapIcon />
          </EmptyMedia>
          <EmptyTitle>Belum ada data pencapaian</EmptyTitle>
          <EmptyDescription>
            Tidak ada rekaman CPL atau CPMK untuk mata kuliah dan semester ini.
          </EmptyDescription>
        </EmptyHeader>
      </Empty>
    )
  }

  return (
    <div className="@container/main flex flex-col gap-4 md:gap-6">
      {hasCpls && (
        <Card className="bg-linear-to-t from-primary/5 to-card shadow-xs dark:bg-card">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <GraduationCapIcon />
              Pencapaian CPL
            </CardTitle>
            <CardDescription>
              CPL mata kuliah {data.course_code}
              {data.semester ? ` (${data.semester})` : ""}.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>CPL</TableHead>
                  <TableHead>Judul</TableHead>
                  <TableHead className="text-right">Skor %</TableHead>
                  {showStatus && (
                    <TableHead className="text-right">Status</TableHead>
                  )}
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.cpls.map((cpl: StudentCplItem) => (
                  <TableRow key={cpl.code}>
                    <TableCell className="font-mono text-sm">{cpl.code}</TableCell>
                    <TableCell>{cpl.title}</TableCell>
                    <TableCell className="text-right font-mono tabular-nums">
                      {cpl.percent != null ? (
                        cpl.percent.toFixed(2)
                      ) : (
                        <span className="text-muted-foreground">n/a</span>
                      )}
                    </TableCell>
                    {showStatus && (
                      <TableCell className="text-right">
                        {cpl.percent == null ? (
                          <Badge variant="outline">n/a</Badge>
                        ) : cpl.percent >= data.threshold_percent! ? (
                          <Badge variant="secondary">Tercapai</Badge>
                        ) : (
                          <Badge variant="destructive">Belum tercapai</Badge>
                        )}
                      </TableCell>
                    )}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {hasCpmks && (
        <Card className="bg-linear-to-t from-primary/5 to-card shadow-xs dark:bg-card">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BookOpenIcon />
              CPMK dan sub-CPMK
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>CPMK</TableHead>
                  <TableHead>Judul</TableHead>
                  <TableHead className="text-right">Skor %</TableHead>
                  <TableHead>Sub-CPMK</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.cpmks.map((cpmk) => (
                  <TableRow key={cpmk.code}>
                    <TableCell className="font-mono text-sm">{cpmk.code}</TableCell>
                    <TableCell>{cpmk.title}</TableCell>
                    <TableCell className="text-right font-mono tabular-nums">
                      {cpmk.percent != null ? (
                        cpmk.percent.toFixed(2)
                      ) : (
                        <span className="text-muted-foreground">n/a</span>
                      )}
                    </TableCell>
                    <TableCell>
                      {Object.entries(cpmk.sub_cpmks).length > 0 ? (
                        <div className="flex flex-col gap-1">
                          {Object.entries(cpmk.sub_cpmks).map(([code, sub]) => (
                            <div key={code} className="flex items-center gap-2 text-sm">
                              <span className="font-mono text-muted-foreground">
                                {sub.code}
                              </span>
                              <span className="flex-1 truncate">{sub.title}</span>
                              <Badge variant="outline" className="text-xs">
                                {sub.score != null ? sub.score.toFixed(2) : "n/a"}
                              </Badge>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <span className="text-muted-foreground text-sm">tidak ada</span>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </div>
  )
}

export default function StudentCplPage() {
  const params = useParams()
  const searchParams = useSearchParams()
  const [courseData, setCourseData] = React.useState<StudentCplBreakdown | null>(
    null
  )
  const [portfolioCourses, setPortfolioCourses] = React.useState<
    StudentCplBreakdown[] | null
  >(null)
  const [displayName, setDisplayName] = React.useState<string | null>(null)
  const [formulaVersion, setFormulaVersion] = React.useState<string>("")
  const [error, setError] = React.useState<string | null>(null)
  const [pending, setPending] = React.useState(true)
  const [refreshing, setRefreshing] = React.useState(false)
  const [reloadKey, setReloadKey] = React.useState(0)

  const nim = params.nim as string
  const courseCode = searchParams.get("course_code") ?? ""
  const semester = searchParams.get("semester") ?? undefined
  const portfolioMode = !courseCode

  React.useEffect(() => {
    let cancelled = false
    void (async () => {
      const token = getToken()
      if (!token) {
        if (!cancelled) {
          setPending(false)
          setError("Masuk untuk melihat pencapaian mahasiswa.")
        }
        return
      }
      if (!cancelled) setError(null)
      try {
        if (portfolioMode) {
          const res = await fetchStudentPortfolio(token, nim, semester)
          if (cancelled) return
          setPortfolioCourses(res.courses)
          setCourseData(null)
          setDisplayName(res.name)
          setFormulaVersion(res.formula_version)
        } else {
          const res = await fetchStudentCplBreakdown(
            token,
            nim,
            courseCode,
            semester
          )
          if (cancelled) return
          setCourseData(res)
          setPortfolioCourses(null)
          setDisplayName(res.name)
          setFormulaVersion(res.formula_version)
        }
      } catch (e) {
        if (cancelled) return
        setCourseData(null)
        setPortfolioCourses(null)
        setError(e instanceof Error ? e.message : "Gagal memuat rincian mahasiswa")
      } finally {
        if (!cancelled) {
          setPending(false)
          setRefreshing(false)
        }
      }
    })()
    return () => {
      cancelled = true
    }
  }, [nim, courseCode, semester, portfolioMode, reloadKey])

  function onRefresh() {
    setRefreshing(true)
    setReloadKey((key) => key + 1)
  }

  const backParams = new URLSearchParams()
  if (courseCode) backParams.set("course_code", courseCode)
  if (semester) backParams.set("semester", semester)
  const backUrl = backParams.size ? `/?${backParams.toString()}` : "/"

  const allCoursesParams = new URLSearchParams()
  if (semester) allCoursesParams.set("semester", semester)
  const allCoursesUrl = `/students/${nim}${allCoursesParams.size ? `?${allCoursesParams.toString()}` : ""}`

  const hasData = portfolioMode
    ? (portfolioCourses?.length ?? 0) > 0
    : courseData != null

  if (pending) {
    return (
      <div className="flex items-center gap-2 text-muted-foreground">
        <Spinner />
        Memuat mahasiswa…
      </div>
    )
  }

  if (error) {
    return (
      <Alert variant="destructive">
        <AlertTitle>Gagal memuat</AlertTitle>
        <AlertDescription>{error}</AlertDescription>
      </Alert>
    )
  }

  if (!hasData) {
    return (
      <Empty className="border">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <GraduationCapIcon />
          </EmptyMedia>
          <EmptyTitle>Tidak ada data</EmptyTitle>
          <EmptyDescription>Tidak ada data pencapaian untuk mahasiswa ini.</EmptyDescription>
        </EmptyHeader>
      </Empty>
    )
  }

  return (
    <div className="@container/main flex flex-col gap-4 md:gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-col gap-2">
          <Link href={backUrl} className="text-sm text-muted-foreground hover:underline">
            <ArrowLeftIcon data-icon="inline-start" />
            Kembali ke Dasbor
          </Link>
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">
              {displayName ?? "Mahasiswa"}{" "}
              <span className="font-normal text-muted-foreground">({nim})</span>
            </h1>
            <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
              <span>
                {portfolioMode
                  ? `Semua mata kuliah${semester ? ` · ${semester}` : ""}`
                  : `${courseData!.course_code}${courseData!.semester ? ` · ${courseData!.semester}` : ""}`}
              </span>
              <Separator className="h-4" orientation="vertical" />
              <span>Formula {formulaVersion}</span>
            </div>
          </div>
          {!portfolioMode && (
            <Link href={allCoursesUrl} className="text-sm text-primary hover:underline">
              Lihat semua mata kuliah mahasiswa ini
            </Link>
          )}
        </div>
        <Button variant="outline" disabled={refreshing} onClick={onRefresh}>
          {refreshing ? <Spinner data-icon="inline-start" /> : null}
          Muat ulang
        </Button>
      </div>

      {portfolioMode && portfolioCourses
        ? portfolioCourses.map((course) => (
            <section key={course.course_code} className="flex flex-col gap-4">
              <h2 className="text-lg font-medium">{course.course_code}</h2>
              <StudentCourseBreakdown data={course} />
            </section>
          ))
        : courseData && <StudentCourseBreakdown data={courseData} />}
    </div>
  )
}
