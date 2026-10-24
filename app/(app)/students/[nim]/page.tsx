"use client"

import * as React from "react"
import { useParams, useSearchParams } from "next/navigation"

import {
  fetchStudentCplBreakdown,
  fetchStudentPortfolio,
  getToken,
} from "@/lib/api"
import type { StudentCplBreakdown, StudentCplItem, StudentPortfolioTerm, CplTimelineItem } from "@/lib/types"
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
import {
  ChartContainer,
  ChartBar,
  ChartLine,
  ChartXAxis,
  ChartYAxis,
  ChartReferenceLine,
  ChartLegend,
  ChartLegendContent,
} from "@/components/ui/chart"
import { BarChart } from "recharts"
import { LineChart } from "recharts"
import { ArrowLeftIcon, GraduationCapIcon, BookOpenIcon } from "lucide-react"
import Link from "next/link"

function StudentCourseBreakdown({ data }: { data: StudentCplBreakdown }) {
  const hasCpls = data.cpls.length > 0
  const hasCpmks = data.cpmks.length > 0
  const showStatus = data.threshold_percent != null

  const scores = data.scores ?? []
  if (!hasCpls && !hasCpmks) {
    if (scores.length === 0) {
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
      <Card>
        <CardHeader>
          <CardTitle>Nilai komponen</CardTitle>
          <CardDescription>
            Nilai impor untuk {data.course_code}
            {data.semester ? ` (${data.semester})` : ""}. Mata kuliah ini belum
            terhubung ke CPMK.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Komponen</TableHead>
                <TableHead className="text-right">Nilai</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {scores.map((row) => (
                <TableRow key={row.code}>
                  <TableCell>{row.label?.replaceAll("\n", " · ") ?? row.code}</TableCell>
                  <TableCell className="text-right font-mono tabular-nums">
                    {row.score != null ? row.score.toFixed(2) : "—"}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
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
                        {cpl.met_threshold == null ? (
                          <Badge variant="outline">n/a</Badge>
                        ) : cpl.met_threshold ? (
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

function SemesterTrendSection({
  data,
  showTable,
  onToggle,
}: {
  data: CplTimelineItem[]
  showTable: boolean
  onToggle: () => void
}) {
  if (data.length === 0) {
    return (
      <section className="flex flex-col gap-4 md:gap-6">
        <h2 className="text-lg font-medium">Semester 1–8</h2>
        <Empty className="border">
          <EmptyHeader>
            <EmptyTitle>Belum ada tren semester.</EmptyTitle>
          </EmptyHeader>
        </Empty>
      </section>
    )
  }
  const seriesColors = ["var(--chart-1)", "var(--chart-2)", "var(--chart-3)", "var(--chart-4)", "var(--chart-5)"]
  const semesters = [1, 2, 3, 4, 5, 6, 7, 8]
  const rows = semesters.map((n) => {
    const obj: Record<string, number | null> & { semester: number } = { semester: n }
    data.forEach((s) => {
      const pt = s.points.find((p) => p.study_semester === n)
      obj[s.code] = pt && pt.percent != null ? pt.percent : null
    })
    return obj
  })
  const config = data.reduce((acc, s, i) => {
    acc[s.code] = { label: s.code, color: seriesColors[i % seriesColors.length] }
    return acc
  }, {} as Record<string, { label: string; color: string }>)
  return (
    <section className="flex flex-col gap-4 md:gap-6">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-medium">Semester 1–8</h2>
        <Button variant="outline" size="sm" onClick={onToggle}>
          {showTable ? "Tampilkan sebagai grafik" : "Tampilkan sebagai tabel"}
        </Button>
      </div>
      {showTable ? (
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>CPL</TableHead>
                {semesters.map((n) => (
                  <TableHead key={n} className="text-center font-mono">{n}</TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.map((item) => (
                <TableRow key={item.code}>
                  <TableCell className="font-mono text-sm">{item.code}</TableCell>
                  {semesters.map((n) => {
                    const pt = item.points.find((p) => p.study_semester === n)
                    return (
                      <TableCell key={n} className="text-center font-mono tabular-nums">
                        {pt && pt.percent != null ? pt.percent.toFixed(2) : "—"}
                      </TableCell>
                    )
                  })}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      ) : (
        <Card>
          <CardContent className="p-4">
            <ChartContainer className="aspect-auto h-64 w-full" config={config}>
              <LineChart data={rows}>
                <ChartXAxis dataKey="semester" tick={{ fontSize: 12 }} />
                <ChartYAxis domain={[0, 100]} />
                <ChartLegend content={<ChartLegendContent />} />
                {data.map((item, i) => (
                  <ChartLine
                    key={item.code}
                    type="monotone"
                    dataKey={item.code}
                    name={item.code}
                    stroke={seriesColors[i % seriesColors.length]}
                    strokeWidth={2}
                    connectNulls={false}
                    dot={{ r: 3 }}
                  />
                ))}
              </LineChart>
            </ChartContainer>
          </CardContent>
        </Card>
      )}
    </section>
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
  const [portfolioAngkatan, setPortfolioAngkatan] = React.useState<number | null>(null)
  const [portfolioTerms, setPortfolioTerms] = React.useState<StudentPortfolioTerm[] | null>(null)
  const [cplProfile, setCplProfile] = React.useState<{ code: string; title: string; percent: number | null; met_threshold: boolean }[] | null>(null)
  const [thresholdPercent, setThresholdPercent] = React.useState<number | null>(null)
  const [cplTimeline, setCplTimeline] = React.useState<{ code: string; title: string; points: { study_semester: number; percent: number | null; met_threshold: boolean }[] }[] | null>(null)
  const [showCplTable, setShowCplTable] = React.useState(false)
  const [showSemesterTable, setShowSemesterTable] = React.useState(false)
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
          setPortfolioAngkatan(res.angkatan)
          setPortfolioTerms(res.terms)
          setCplProfile(res.cpl_profile ?? null)
          setThresholdPercent(res.threshold_percent ?? null)
          setCplTimeline(res.cpl_timeline ?? null)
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
          setPortfolioAngkatan(null)
          setPortfolioTerms(null)
          setCplProfile(null)
          setThresholdPercent(null)
          setCplTimeline(null)
          setDisplayName(res.name)
          setFormulaVersion(res.formula_version)
        }
      } catch (e) {
        if (cancelled) return
        setCourseData(null)
        setPortfolioCourses(null)
        setPortfolioAngkatan(null)
        setPortfolioTerms(null)
        setCplProfile(null)
        setThresholdPercent(null)
        setCplTimeline(null)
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
              {portfolioMode && (
                <>
                  <Separator className="h-4" orientation="vertical" />
                  <span>
                    Angkatan {portfolioAngkatan != null ? portfolioAngkatan : "—"}
                  </span>
                  <Separator className="h-4" orientation="vertical" />
                  <span>
                    {(() => {
                      const terms = portfolioTerms ?? []
                      const nonNull = terms.map((t) => t.study_semester).filter((v): v is number => v != null)
                      const n = nonNull.length ? Math.max(...nonNull) : null
                      return n != null ? `semester ke-${n} (estimasi)` : "—"
                    })()}
                  </span>
                </>
              )}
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

      {portfolioMode && (
        <section className="flex flex-col gap-4 md:gap-6">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-medium">Profil CPL</h2>
            {(cplProfile ?? []).length > 0 && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setShowCplTable((s) => !s)}
              >
                {showCplTable ? "Tampilkan sebagai grafik" : "Tampilkan sebagai tabel"}
              </Button>
            )}
          </div>
          {(cplProfile ?? []).length === 0 ? (
            <Empty className="border">
              <EmptyHeader>
                <EmptyTitle>Belum ada profil CPL.</EmptyTitle>
              </EmptyHeader>
            </Empty>
          ) : showCplTable ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>CPL</TableHead>
                  <TableHead>Skor %</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {cplProfile!.map((item) => (
                  <TableRow key={item.code}>
                    <TableCell className="font-mono text-sm">{item.code}</TableCell>
                    <TableCell className="font-mono tabular-nums">
                      {item.percent != null ? item.percent.toFixed(2) : "—"}
                    </TableCell>
                    <TableCell>
                      {item.met_threshold ? (
                        <Badge variant="secondary">Tercapai</Badge>
                      ) : (
                        <Badge variant="destructive">Belum tercapai</Badge>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <Card>
              <CardContent className="p-4">
                <ChartContainer className="aspect-auto h-64 w-full" config={{ series1: { color: "var(--chart-1)" } }}>
                  <BarChart data={cplProfile ?? []}>
                    <ChartXAxis dataKey="code" />
                    <ChartYAxis domain={[0, 100]} />
                    {thresholdPercent != null && (
                      <ChartReferenceLine y={thresholdPercent} stroke="var(--chart-2)" />
                    )}
                    <ChartBar dataKey="percent" fill="var(--chart-1)" />
                  </BarChart>
                </ChartContainer>
              </CardContent>
            </Card>
          )}
        </section>
      )}

      {portfolioMode && (portfolioTerms ?? []).length > 0 && (() => {
        const terms = portfolioTerms ?? []
        const allCodes = Array.from(new Set(terms.flatMap((t) => t.cpmks.flatMap((c) => Object.keys(c.sub_cpmks)))))
        allCodes.sort((a, b) => a.localeCompare(b))
        const hasCodes = allCodes.length > 0
        return (
          <section className="flex flex-col gap-4 md:gap-6">
            <h2 className="text-lg font-medium">MK × Sub-CPMK</h2>
            {!hasCodes ? (
              <Empty className="border">
                <EmptyHeader>
                  <EmptyTitle>Belum ada sub-CPMK.</EmptyTitle>
                </EmptyHeader>
              </Empty>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>MK · Semester</TableHead>
                      {allCodes.map((code) => (
                        <TableHead key={code} className="font-mono text-xs">{code}</TableHead>
                      ))}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {terms.map((term) => (
                      <TableRow key={term.course_code + "-" + (term.semester ?? "") + "-" + (term.study_semester ?? "")}>
                        <TableCell className="font-medium whitespace-nowrap text-sm">
                          {term.course_code} · {term.semester ?? "—"}
                          {term.study_semester != null ? ` · semester ke-${term.study_semester} (estimasi)` : ""}
                        </TableCell>
                        {allCodes.map((code) => {
                          const match = term.cpmks
                            .map((c) => c.sub_cpmks[code])
                            .filter((s): s is NonNullable<typeof s> => s != null)[0]
                          const score = match?.score
                          return (
                            <TableCell key={code} className={score != null ? "bg-muted font-mono tabular-nums" : ""}>
                              {score != null ? score.toFixed(2) : "—"}
                            </TableCell>
                          )
                        })}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </section>
        )
      })()}

      {portfolioMode && (
        <SemesterTrendSection
          data={cplTimeline ?? []}
          showTable={showSemesterTable}
          onToggle={() => setShowSemesterTable((s) => !s)}
        />
      )}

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
