// Layout adapted from next-shadcn-admin-dashboard (MIT), Academy dashboard.
"use client"

import Link from "next/link"
import { ArrowDown, ArrowUp, Info, Minus } from "lucide-react"

import { CourseAchievement, ProgramTimeline } from "@/components/dashboard/program-charts"
import { DataBanners } from "@/components/dashboard/DataBanners"
import { SectionCard, SectionLink, SemesterTile } from "@/components/dashboard/section-card"
import { StatusBadge, statusTone } from "@/components/dashboard/StatusBadge"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardAction, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty"
import { Skeleton } from "@/components/ui/skeleton"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { useApi } from "@/hooks/use-api"
import { useFilters } from "@/hooks/use-filters"
import { useSession } from "@/hooks/use-session"
import { followupStatus } from "@/components/followups/followup-options"
import { CreateFollowupButton } from "@/components/followups/followup-sheet"
import { useOfficialSettings } from "@/components/dashboard/threshold-settings"
import { formatPercent as percent } from "@/lib/dashboard-format"
import { cn } from "@/lib/utils"
import type { Followup, ProgramCpl, ProgramResp, ProgramTrendPoint } from "@/lib/types"

const kpiGrid = "grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4"
const cardGrid = "grid min-w-0 grid-cols-1 gap-4 xl:grid-cols-12"
const integer = new Intl.NumberFormat("id-ID")
const decimal = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 1 })

function average(values: { pct_capai: number | null }[]) {
  const measured = values.flatMap(({ pct_capai }) => pct_capai === null ? [] : [pct_capai])
  return measured.length ? measured.reduce((sum, value) => sum + value, 0) / measured.length : null
}

function semesterDelta(points: ProgramTrendPoint[], semester: string | null) {
  const terms = [...new Map(points.map((point) => [point.semester, point.semester_key]))]
    .sort((a, b) => a[1] - b[1])
    .map(([label]) => label)
  const active = semester ? terms.indexOf(semester) : terms.length - 1
  if (active < 1) return null
  const current = average(points.filter((point) => point.semester === terms[active]))
  const previous = average(points.filter((point) => point.semester === terms[active - 1]))
  return current === null || previous === null
    ? null
    : { value: Math.round((current - previous) * 10) / 10, current: terms[active], previous: terms[active - 1] }
}

function Kpi({
  title, info, value, note, delta,
}: {
  title: string
  info: string
  value: string
  note: string
  delta?: ReturnType<typeof semesterDelta>
}) {
  const Icon = !delta?.value ? Minus : delta.value > 0 ? ArrowUp : ArrowDown
  return (
    <Card>
      <CardHeader>
        <CardTitle><h2 className="text-sm">{title}</h2></CardTitle>
        <CardAction>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button variant="ghost" size="icon-sm" className="-my-1 text-muted-foreground" aria-label={`Tentang ${title}`}><Info /></Button>
            </TooltipTrigger>
            <TooltipContent>{info}</TooltipContent>
          </Tooltip>
        </CardAction>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-4xl tracking-tight tabular-nums">{value}</span>
          {delta && (
            <Badge
              variant="outline"
              className={cn(delta.value > 0 && "text-success", delta.value < 0 && "text-destructive")}
              title={`${delta.current} dibanding ${delta.previous}`}
            >
              <Icon aria-hidden /> {decimal.format(delta.value)} poin
            </Badge>
          )}
        </div>
        <p className="text-end text-xs text-muted-foreground">{note}</p>
      </CardContent>
    </Card>
  )
}

export function ProgramSkeleton() {
  return (
    <div className="flex flex-col gap-4" role="status" aria-label="Memuat ringkasan CPL">
      <div className={kpiGrid}>
        {[0, 1, 2, 3].map((item) => <Skeleton key={item} className="h-32 motion-reduce:animate-none" />)}
      </div>
      <div className={cardGrid}>
        <Skeleton className="h-80 motion-reduce:animate-none xl:col-span-5" />
        <Skeleton className="h-80 motion-reduce:animate-none xl:col-span-7" />
      </div>
      <div className={cardGrid}>
        <Skeleton className="h-72 motion-reduce:animate-none xl:col-span-8" />
        <Skeleton className="h-72 motion-reduce:animate-none xl:col-span-4" />
      </div>
    </div>
  )
}

export function PanelError({ message, retry }: { message: string; retry: () => void }) {
  return (
    <Alert variant="destructive">
      <AlertTitle>Gagal memuat data</AlertTitle>
      <AlertDescription className="flex flex-col items-start gap-2">
        {message}
        <Button type="button" variant="outline" size="sm" onClick={retry}>Coba lagi</Button>
      </AlertDescription>
    </Alert>
  )
}

export function ProgramSummary({ program, visibleCpls, followups, hasImports, latestSemesterKey }: { program: ReturnType<typeof useApi<ProgramResp>>; visibleCpls: ProgramCpl[]; followups: ReturnType<typeof useApi<Followup[]>>; hasImports: boolean | undefined; latestSemesterKey?: number }) {
  const { filters, params } = useFilters()
  const { user } = useSession()
  const { thresholdRevision } = useOfficialSettings()
  const trendQuery = new URLSearchParams()
  if (thresholdRevision) trendQuery.set("settings_revision", String(thresholdRevision))
  if (filters.angkatan) trendQuery.set("angkatan", filters.angkatan)
  const trend = useApi<ProgramTrendPoint[]>(`/api/v1/aggregates/program/trend?${trendQuery}`)
  const href = (key: string, value: string) => {
    const next = new URLSearchParams(params.toString())
    next.set(key, value)
    return `/?${next}`
  }

  if (program.error) return <PanelError message={program.error} retry={program.retry} />
  if (!program.data) return <ProgramSkeleton />
  const data = program.data
  if (!data.cpls.length) {
    return (
      <Empty className="border">
        <EmptyHeader>
          <EmptyTitle>{hasImports === false ? "Belum ada data impor" : filters.semester || filters.angkatan ? "Belum ada data untuk filter ini" : "Belum ada data CPL prodi"}</EmptyTitle>
          <EmptyDescription>Impor nilai dan terapkan pemetaan CPMK–CPL untuk mulai mengukur ketercapaian.</EmptyDescription>
        </EmptyHeader>
        {user?.role === "admin" && <EmptyContent><Button asChild size="sm"><Link href="/import">Impor nilai</Link></Button><Button asChild size="sm" variant="outline"><Link href="/mapping">Impor pemetaan</Link></Button></EmptyContent>}
      </Empty>
    )
  }

  const threshold = data.params.proporsi_min * 100
  const estimated = data.cpls.filter((cpl) => cpl.contributors.some((course) => course.mapping_status === "ESTIMASI"))
  const estimatedCodes = new Set(estimated.map((cpl) => cpl.code))
  const contributors = data.cpls.flatMap((cpl) => cpl.contributors)
  const courses = new Set(contributors.map((course) => course.course_code))
  const estimatedCourses = [...new Set(contributors.filter((course) => course.mapping_status === "ESTIMASI").map((course) => course.course_code))]
  const reached = data.cpls.filter((cpl) => cpl.status === "TERCAPAI").length
  const below = data.cpls.filter((cpl) => cpl.status === "BELUM").length
  const actions = (followups.data ?? []).map((item) => ({ item, status: followupStatus(item, latestSemesterKey) }))
  const open = actions.filter(({ item }) => item.status === "OPEN").length
  const late = actions.filter(({ status }) => status === "Lewat target").length
  const done = actions.filter(({ status }) => status === "SELESAI").length
  const upcoming = actions.toSorted((a, b) =>
    Number(b.item.status === "OPEN") - Number(a.item.status === "OPEN")
      || (a.item.semester_target_key || Infinity) - (b.item.semester_target_key || Infinity)
  ).slice(0, 4)
  const delta = semesterDelta(trend.data ?? [], data.filters.semester)
  const trendCode = data.cpls.find((cpl) => cpl.status === "BELUM")?.code ?? data.cpls[0].code

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <section className={kpiGrid} aria-label="Indikator CPL prodi">
        <Kpi title="Mahasiswa terukur" value={integer.format(data.n_students)}
          info="Mahasiswa unik dengan skor pada setidaknya satu CPL prodi."
          note={`Dari ${integer.format(courses.size)} mata kuliah · ${filters.angkatan ? `angkatan ${filters.angkatan}` : "semua angkatan"}`} />
        <Kpi title="Rata-rata ketercapaian CPL" value={percent(average(data.cpls))} delta={delta}
          info="Rata-rata proporsi mahasiswa yang memenuhi skor minimum pada setiap CPL terukur."
          note={delta ? `${data.filters.semester ? "Dibanding " : "Perubahan tren sejak "}${delta.previous}${estimated.length ? " · ESTIMASI" : ""}` : estimated.length ? "Memuat pemetaan ESTIMASI" : "Dari CPL terukur"} />
        <Kpi title="CPL tercapai" value={`${integer.format(reached)}/${integer.format(data.cpls.length)}`}
          info={`CPL dengan data memadai dan proporsi ketercapaian minimal ${percent(threshold)}.`}
          note={`${integer.format(below)} di bawah ambang · ${integer.format(estimated.length)} ESTIMASI`} />
        <Kpi title="Tindak lanjut" value={followups.data ? integer.format(open) : "—"}
          info="Jumlah tindak lanjut terbuka, termasuk yang lewat semester target."
          note={followups.data ? `${integer.format(open)} terbuka · ${integer.format(late)} lewat target · ${integer.format(done)} selesai` : followups.error ? "Gagal memuat tindak lanjut" : "Memuat tindak lanjut…"} />
      </section>
      <div className={cn("grid gap-2 [&>p]:col-span-full", !data.params.is_official && estimated.length > 0 && "md:grid-cols-2")}>
        <DataBanners official={data.params.is_official} mappingStatus={estimated.length ? "ESTIMASI" : "RESMI"}
          estimatedCourses={estimatedCourses} courseCount={courses.size} formulaVersion={data.formula_version} />
      </div>
      {data.warnings.length > 0 && (
        <ul className="list-disc ps-5 text-xs text-muted-foreground">
          {data.warnings.map((warning) => <li key={warning}>{warning}</li>)}
        </ul>
      )}

      <div className={cardGrid}>
        <SectionCard className="min-w-0 xl:col-span-5" title="Status per CPL"
          action={<SectionLink href={href("scope", "mk")}>Lihat detail</SectionLink>}>
          <ul className="divide-y divide-border">
            {visibleCpls.map((cpl) => {
              const isEstimated = estimatedCodes.has(cpl.code)
              return (
                <li key={cpl.code}>
                  <Link href={href("cpl", cpl.code)} scroll={false} className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-sm py-3 hover:bg-muted/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
                    <span className={cn("w-1 shrink-0 self-stretch rounded-full bg-current", statusTone[isEstimated && cpl.status !== "BELUM" ? "ESTIMASI" : cpl.status] ?? "text-muted-foreground")} aria-hidden />
                    <span className="flex min-w-32 flex-1 flex-col gap-1">
                      <span className="text-sm font-medium">{cpl.code} {cpl.title}</span>
                      <span className="text-xs text-muted-foreground tabular-nums">{percent(cpl.pct_capai)} · ambang {percent(threshold)}</span>
                    </span>
                    <span className="flex flex-wrap gap-1">
                      <StatusBadge status={cpl.status} />
                      {isEstimated && <StatusBadge status="ESTIMASI" />}
                    </span>
                  </Link>
                  {cpl.status === "BELUM" && <div className="pb-3"><CreateFollowupButton cpl={cpl.code} course={cpl.contributors.length === 1 ? cpl.contributors[0].course_code : undefined} semester={filters.semester} /></div>}
                </li>
              )
            })}
          </ul>
          {data.excluded_courses.length > 0 && <p className="mt-2 text-xs text-muted-foreground">Di luar pengukuran: {data.excluded_courses.map((course) => `${course.course_code} (${course.reason})`).join(", ")}.</p>}
        </SectionCard>
        <SectionCard className="min-w-0 xl:col-span-7" title="Ketercapaian per mata kuliah"
          action={<SectionLink href={href("tab", "peta")}>Lihat Peta CPL</SectionLink>}>
          {visibleCpls.some((cpl) => cpl.contributors.length > 0) && <CourseAchievement cpls={visibleCpls} threshold={threshold} />}
        </SectionCard>
      </div>

      <div className={cardGrid}>
        <SectionCard className="min-w-0 xl:col-span-8" title="Tren ketercapaian per CPL"
          action={<SectionLink href={href("cpl", trendCode)}>Lihat tren</SectionLink>}>
          {trend.error ? <PanelError message={trend.error} retry={trend.retry} /> : trend.loading ? <Skeleton className="h-56 motion-reduce:animate-none" /> : (
            <ProgramTimeline points={trend.data ?? []} actions={followups.data ?? []} cplHref={(code) => href("cpl", code)} />
          )}
        </SectionCard>
        <SectionCard className="min-w-0 xl:col-span-4" title="Tindak lanjut terdekat"
          action={<SectionLink href={href("tab", "tindak-lanjut")}>Lihat semua</SectionLink>}>
          {followups.error ? <PanelError message={followups.error} retry={followups.retry} /> : followups.loading ? <Skeleton className="h-40 motion-reduce:animate-none" /> : upcoming.length ? (
            <ul className="divide-y divide-border">
              {upcoming.map(({ item, status }) => (
                <li key={item.id} className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
                  <SemesterTile semester={item.semester_target} />
                  <div className="flex min-w-0 flex-1 flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-medium wrap-break-word">{item.tindakan}</p>
                      <p className="text-xs text-muted-foreground wrap-break-word">{item.cpl_code} · {item.course_code} · PIC {item.pic}</p>
                    </div>
                    <StatusBadge status={status} />
                  </div>
                </li>
              ))}
            </ul>
          ) : <p className="text-sm text-muted-foreground">Belum ada tindak lanjut.</p>}
        </SectionCard>
      </div>
      <p className="text-xs text-muted-foreground">Bukti evaluasi ketercapaian kurikulum OBE untuk LED C.2 butir 2.3.B.</p>
    </div>
  )
}
