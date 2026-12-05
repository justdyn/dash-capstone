// Layout and dotted fills adapted from next-shadcn-admin-dashboard (MIT), Academy dashboard.
"use client"

import Link from "next/link"
import { useId, useState } from "react"
import { Bar, BarChart, CartesianGrid, Cell, ReferenceLine, XAxis, YAxis } from "recharts"

import { DotPattern } from "@/components/dashboard/section-card"
import { StatusBadge } from "@/components/dashboard/StatusBadge"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import { ChartContainer, ChartLegend, ChartLegendContent, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart"
import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { formatPercent, statusLabel } from "@/lib/dashboard-format"
import type { Followup, ProgramCpl, ProgramTrendPoint } from "@/lib/types"

export function CourseAchievement({ cpls, threshold }: { cpls: ProgramCpl[]; threshold: number }) {
  const id = useId()
  const tableId = useId()
  const [showTable, setShowTable] = useState(false)
  const contributions = cpls.flatMap((cpl) =>
    cpl.contributors.map((course) => ({ ...course, cpl: cpl.code, weighting: cpl.weighting }))
  )
  const courses = [...new Set(contributions.map((course) => course.course_code))].sort()
  const byCourse = new Map(courses.map((code) => [code, new Map<string, (typeof contributions)[number]>()]))
  for (const item of contributions) byCourse.get(item.course_code)?.set(item.cpl, item)
  const series = cpls.map((cpl, index) => {
    const key = `cpl${index}`
    return { code: cpl.code, key, color: `var(--chart-${index % 5 + 1})`, pattern: `${id}-${key}` }
  })
  const config: ChartConfig = Object.fromEntries(series.map(({ key, code, color }) => [key, { label: code, color }]))
  const rows = courses.map((code) => ({
    code,
    ...Object.fromEntries(series.map(({ key, code: cpl }) => [key, byCourse.get(code)?.get(cpl)?.pct_capai ?? null])),
  }))
  const hasBelow = contributions.some((course) => course.status === "BELUM")
  const hasEstimate = contributions.some((course) => course.mapping_status === "ESTIMASI")
  const plotWidth = Math.max(260, courses.length * Math.max(90, series.length * 13))

  return (
    <div className="flex min-w-0 flex-col gap-2">
      <div className="overflow-x-auto pb-1" tabIndex={0} role="region" aria-label="Grafik ketercapaian per mata kuliah">
        <ChartContainer config={config} className="aspect-auto h-70 w-full" style={{ minWidth: plotWidth }}>
          <BarChart accessibilityLayer data={rows} margin={{ top: 4, right: 8, left: 0, bottom: 5 }} barGap={2}>
            <defs>
              {series.map(({ pattern, color }) => <DotPattern key={pattern} id={pattern} color={color} />)}
              <DotPattern id={`${id}-below`} color="var(--destructive)" />
            </defs>
            <CartesianGrid vertical={false} strokeDasharray="3 3" />
            <XAxis dataKey="code" tick={{ fill: "var(--muted-foreground)" }} tickLine={false} axisLine={false} interval={0} tickMargin={8} />
            <YAxis width={40} domain={[0, 100]} tick={{ fill: "var(--muted-foreground)" }} tickLine={false} axisLine={false} tickFormatter={(value: number) => `${value}%`} />
            <ReferenceLine y={threshold} stroke="var(--muted-foreground)" strokeDasharray="4 4" />
            <ChartTooltip cursor={false} content={<ChartTooltipContent hideIndicator formatter={(value, key, item) => {
              const cpl = config[String(key)]?.label
              const course = byCourse.get(item.payload?.code)?.get(String(cpl))
              return <span>{cpl} · {formatPercent(Number(value))}{course ? ` · ${statusLabel(course.status)}` : ""}{course?.mapping_status === "ESTIMASI" ? " · ESTIMASI" : ""}</span>
            }} />} />
            <ChartLegend verticalAlign="top" content={<ChartLegendContent className="flex-wrap justify-start pb-3" />} />
            {series.map(({ key, code, color, pattern }) => (
              <Bar key={key} dataKey={key} fill={color} radius={[4, 4, 0, 0]} maxBarSize={28} isAnimationActive={false}>
                {courses.map((course) => <Cell key={course} fill={`url(#${byCourse.get(course)?.get(code)?.status === "BELUM" ? `${id}-below` : pattern})`} />)}
              </Bar>
            ))}
          </BarChart>
        </ChartContainer>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
          <span>Ambang {formatPercent(threshold)}</span>
          {hasBelow && <span className="inline-flex items-center gap-1"><span className="size-2 rounded-sm bg-destructive" aria-hidden />Di bawah ambang</span>}
          {hasEstimate && <StatusBadge status="ESTIMASI" />}
        </p>
        <Button type="button" size="sm" variant="outline" aria-expanded={showTable} aria-controls={tableId}
          onClick={() => setShowTable(!showTable)}>{showTable ? "Sembunyikan tabel" : "Lihat tabel"}</Button>
      </div>
      <div id={tableId} hidden={!showTable}>
        {showTable && (
          <Table>
            <TableCaption>Ketercapaian dan pemetaan per mata kuliah</TableCaption>
            <TableHeader><TableRow>
              <TableHead>Mata kuliah</TableHead><TableHead>CPL</TableHead><TableHead>Capaian</TableHead><TableHead>Status</TableHead><TableHead>Mahasiswa</TableHead><TableHead>Bobot prodi</TableHead>
            </TableRow></TableHeader>
            <TableBody>
              {contributions.map((item) => (
                <TableRow key={`${item.course_code}-${item.cpl}`}>
                  <TableCell>{item.course_code} {item.course_name}</TableCell>
                  <TableCell>{item.cpl}</TableCell>
                  <TableCell className="tabular-nums">{formatPercent(item.pct_capai)}</TableCell>
                  <TableCell><div className="flex flex-wrap gap-1"><StatusBadge status={item.status} />{item.mapping_status === "ESTIMASI" && <StatusBadge status="ESTIMASI" />}</div></TableCell>
                  <TableCell className="tabular-nums">{item.n.toLocaleString("id-ID")}</TableCell>
                  <TableCell>{item.weighting === "sks" ? `${item.sks} SKS` : "Setara"}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>
    </div>
  )
}

export function ProgramTimeline({
  points, actions, cplHref,
}: {
  points: ProgramTrendPoint[]
  actions: Followup[]
  cplHref: (code: string) => string
}) {
  const [showTable, setShowTable] = useState(false)
  const tableId = useId()
  if (!points.length) return <p className="text-sm text-muted-foreground">Belum ada tren untuk filter ini.</p>

  const codes = [...new Set(points.map((point) => point.code))].sort()
  const ordered = points.toSorted((a, b) => a.semester_key - b.semester_key)
  const semesters = [...new Set(ordered.map((point) => point.semester))]
  const cells = new Map(ordered.map((point) => [`${point.code}|${point.semester}`, point]))
  const markers = new Map<string, Set<string>>()
  for (const action of actions) {
    for (const [semester, label] of [[action.semester, "Tindak lanjut dibuat"], [action.semester_target, "Target tindak lanjut"]]) {
      const key = `${action.cpl_code}|${semester}`
      const labels = markers.get(key) ?? new Set<string>()
      labels.add(label)
      markers.set(key, labels)
    }
  }
  return (
    <div className="flex min-w-0 flex-col gap-3">
      <div className="overflow-x-auto pb-2" role="region" aria-label="Tren CPL menurut semester" tabIndex={0}>
        <div className="grid items-center gap-2" style={{ gridTemplateColumns: `4rem repeat(${semesters.length}, minmax(6.5rem, 1fr))` }}>
          <span className="text-xs font-medium text-muted-foreground">CPL</span>
          {semesters.map((semester) => <span key={semester} className="text-xs font-medium text-muted-foreground">{semester}</span>)}
          {codes.map((code) => [
            <Link key={code} href={cplHref(code)} scroll={false} className="rounded-sm text-sm font-medium underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-ring">{code}</Link>,
            ...semesters.map((semester) => {
              const key = `${code}|${semester}`
              const point = cells.get(key)
              const labels = [...(markers.get(key) ?? [])]
              return (
                <div key={key} className="flex min-h-14 min-w-0 flex-col justify-center gap-1 rounded-md bg-muted/40 p-2">
                  <div className="flex items-center gap-2">
                    <div className="h-2 flex-1 rounded-full bg-muted" aria-hidden="true">
                      {point?.pct_capai != null && (
                        <div className="h-full rounded-full bg-chart-2" style={{ width: `${point.pct_capai}%` }} />
                      )}
                    </div>
                    <span className="text-xs tabular-nums">{formatPercent(point?.pct_capai ?? null)}</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1">
                    {point?.contributors.map((course) => (
                      <Tooltip key={course.course_code}>
                        <TooltipTrigger asChild>
                          <button type="button" className="rounded-md focus-visible:outline-2 focus-visible:outline-ring"
                            aria-label={`${course.course_code}, ${course.course_name ?? ""}, ${formatPercent(course.pct_capai)}, pemetaan ${course.mapping_status}`}>
                            <Avatar className="h-6 w-auto rounded-md">
                              <AvatarFallback className="rounded-md bg-background px-1.5 text-xs font-medium">{course.course_code.slice(-4)}</AvatarFallback>
                            </Avatar>
                          </button>
                        </TooltipTrigger>
                        <TooltipContent>{course.course_code} {course.course_name} · {formatPercent(course.pct_capai)} · {course.mapping_status}</TooltipContent>
                      </Tooltip>
                    ))}
                    {point?.contributors.some((course) => course.mapping_status === "ESTIMASI") && <StatusBadge status="ESTIMASI" />}
                  </div>
                  {labels.length > 0 && <span className="text-xs text-muted-foreground">{labels.join(" · ")}</span>}
                </div>
              )
            }),
          ])}
        </div>
      </div>
      <div>
        <Button type="button" size="sm" variant="outline" aria-expanded={showTable} aria-controls={tableId}
          onClick={() => setShowTable(!showTable)}>{showTable ? "Sembunyikan tabel" : "Lihat tabel tren"}</Button>
      </div>
      <div id={tableId} hidden={!showTable}>
        {showTable && (
          <Table>
            <TableCaption>Tren ketercapaian CPL per semester</TableCaption>
            <TableHeader><TableRow>
              <TableHead>CPL</TableHead><TableHead>Semester</TableHead><TableHead>Capaian</TableHead><TableHead>Kontributor</TableHead><TableHead>Tindak lanjut</TableHead>
            </TableRow></TableHeader>
            <TableBody>
              {ordered.map((point) => (
                <TableRow key={`${point.code}|${point.semester}`}>
                  <TableCell>{point.code}</TableCell><TableCell>{point.semester}</TableCell>
                  <TableCell className="tabular-nums">{formatPercent(point.pct_capai)}</TableCell>
                  <TableCell className="whitespace-normal">{point.contributors.map((course) => `${course.course_code} ${course.course_name ?? ""} (${formatPercent(course.pct_capai)}, ${course.mapping_status})`).join(" · ")}</TableCell>
                  <TableCell>{[...(markers.get(`${point.code}|${point.semester}`) ?? [])].join(" · ") || "—"}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>
    </div>
  )
}
