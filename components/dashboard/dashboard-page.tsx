// Layout adapted from next-shadcn-admin-dashboard (MIT), Academy dashboard.
"use client"

import Link from "next/link"
import { useRef } from "react"
import { Download, Upload, X } from "lucide-react"

import { ClassDashboard } from "@/components/class-dashboard/class-dashboard"
import { CplDrilldown } from "@/components/dashboard/cpl-drilldown"
import { CplMap } from "@/components/dashboard/cpl-map"
import { DashboardHome } from "@/components/dashboard/dashboard-home"
import { PanelError, ProgramSummary } from "@/components/dashboard/program-summary"
import { FollowupPanel } from "@/components/followups/FollowupPanel"
import { DashboardFilters } from "@/components/dashboard/dashboard-filters"
import { CreateFollowupButton, FollowupProvider, useFollowupList } from "@/components/followups/followup-sheet"
import { ThresholdSettings, ThresholdSettingsButton, useOfficialSettings } from "@/components/dashboard/threshold-settings"
import { Button } from "@/components/ui/button"
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { useApi } from "@/hooks/use-api"
import { useFilters } from "@/hooks/use-filters"
import { useSession } from "@/hooks/use-session"
import { normalizeSearch } from "@/lib/filter-values"
import { metricsQuery } from "@/lib/dashboard-format"
import { matchesDashboardSearch, searchProgramCpls } from "@/lib/dashboard-search"
import type { CplMapResp, FiltersRead, Followup, MetricsResp, ProgramResp } from "@/lib/types"

const TABS = ["ringkasan", "peta", "kelas", "tindak-lanjut"] as const

export function DashboardPage() {
  return <ThresholdSettings><FollowupProvider><DashboardContent /></FollowupProvider></ThresholdSettings>
}

function DashboardContent() {
  const { filters, params, setFilter, setFilters } = useFilters()
  const { user } = useSession()
  const isAdmin = user?.role === "admin"
  const catalog = useApi<FiltersRead>("/api/v1/filters")
  const raw = params.get("tab") ?? ""
  const tab = (TABS as readonly string[]).includes(raw) ? raw : "ringkasan"
  const cpl = params.get("cpl") ?? ""
  const scope = params.get("scope") === "mk" ? "mk" : "prodi"
  const summaryCourse = filters.course || catalog.data?.courses[0]
  const sheetTrigger = useRef<HTMLElement | null>(null)
  const hour = new Date().getHours()
  const greeting = hour < 4 || hour >= 19 ? "malam" : hour < 11 ? "pagi" : hour < 15 ? "siang" : "sore"
  const name = user?.full_name?.trim() || user?.email
  const changeTab = (value: string) => setFilter("tab", value === "ringkasan" ? "" : value)

  return (
    <div
      className="flex min-w-0 flex-col gap-4"
      onClickCapture={(event) => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
        const link = event.target instanceof Element ? event.target.closest("a") : null
        if (link && new URL(link.href).searchParams.has("cpl")) sheetTrigger.current = link
      }}
    >
      <header className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="flex flex-col gap-1">
          <h1 className="text-3xl tracking-tight">Dasbor CPL</h1>
          <p className="text-sm text-muted-foreground">
            Selamat {greeting}{name ? `, ${name}` : ""}. Ringkasan ketercapaian CPL untuk filter aktif.
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          {isAdmin && <Button asChild size="sm"><Link href="/import"><Upload data-icon="inline-start" />Impor nilai</Link></Button>}
          <Button asChild size="sm" variant={isAdmin ? "outline" : "default"}>
            <Link href="/export"><Download data-icon="inline-start" />Ekspor bukti</Link>
          </Button>
          {tab === "ringkasan" && <ThresholdSettingsButton />}
          {tab === "ringkasan" && <CreateFollowupButton course={scope === "mk" ? summaryCourse : undefined} semester={filters.semester} label="Tindak lanjut baru" />}
        </div>
      </header>
      <Tabs
        value={tab}
        onValueChange={changeTab}
      >
        <TabsList className="grid w-full grid-cols-2 justify-start gap-1 group-data-horizontal/tabs:h-auto sm:inline-flex sm:w-fit">
          <TabsTrigger className="h-8 text-xs sm:text-sm" value="ringkasan">Ringkasan CPL</TabsTrigger>
          <TabsTrigger className="h-8 text-xs sm:text-sm" value="peta">Peta Pemenuhan CPL</TabsTrigger>
          <TabsTrigger className="h-8 text-xs sm:text-sm" value="kelas">Kelas</TabsTrigger>
          <TabsTrigger className="h-8 text-xs sm:text-sm" value="tindak-lanjut">Tindak lanjut</TabsTrigger>
        </TabsList>
        <TabsContent value="ringkasan" className="flex min-w-0 flex-col gap-4 pt-2">
          <DashboardSummary catalog={catalog} />
        </TabsContent>
        <TabsContent value="peta" className="pt-2">
          <CplMap />
          {catalog.error && <PanelError message={catalog.error} retry={catalog.retry} />}
        </TabsContent>
        <TabsContent value="kelas" className="pt-2">
          <ClassDashboard catalog={catalog} />
        </TabsContent>
        <TabsContent value="tindak-lanjut" className="pt-2">
          <FollowupPanel dashboard={{ catalog: catalog.data, detailHref: (item) => {
            const next = new URLSearchParams(params.toString())
            next.set("cpl", item.cpl_code)
            next.set("cpl_course", item.course_code)
            return `/?${next}`
          } }} />
          {catalog.error && <PanelError message={catalog.error} retry={catalog.retry} />}
        </TabsContent>
      </Tabs>
      <Sheet
        open={Boolean(cpl)}
        onOpenChange={(open) => (open ? null : setFilters({ cpl: "", cpl_course: "" }))}
      >
        <SheetContent
          showCloseButton={false}
          className="w-full overflow-y-auto overscroll-contain motion-reduce:animate-none sm:max-w-3xl"
          onCloseAutoFocus={(event) => {
            const trigger = sheetTrigger.current
            sheetTrigger.current = null
            if (!trigger?.isConnected) return
            event.preventDefault()
            requestAnimationFrame(() => trigger.focus({ preventScroll: true }))
          }}
        >
          <SheetClose asChild><Button variant="ghost" size="icon-sm" className="absolute end-4 top-4 bg-secondary" aria-label="Tutup detail CPL"><X /></Button></SheetClose>
          <SheetHeader className="pe-12">
            <SheetTitle className="font-mono">{cpl}</SheetTitle>
            <SheetDescription>
              Detail CPL untuk filter yang aktif.
            </SheetDescription>
          </SheetHeader>
          <div className="px-4 pb-6">
            {cpl ? <CplDrilldown code={cpl} courseOverride={params.get("cpl_course") ?? (tab === "kelas" ? params.get("k_course") ?? catalog.data?.latest_course ?? undefined : scope === "mk" ? summaryCourse : undefined)} /> : null}
          </div>
        </SheetContent>
      </Sheet>
    </div>
  )
}

function DashboardSummary({ catalog }: { catalog: ReturnType<typeof useApi<FiltersRead>> }) {
  const { filters, params } = useFilters()
  const { thresholdRevision } = useOfficialSettings()
  const courseScope = params.get("scope") === "mk"
  const course = filters.course || catalog.data?.courses[0] || ""
  const programQuery = new URLSearchParams()
  if (thresholdRevision) programQuery.set("settings_revision", String(thresholdRevision))
  if (filters.semester) programQuery.set("semester", filters.semester)
  if (filters.angkatan) programQuery.set("angkatan", filters.angkatan)
  const metricsPath = courseScope ? metricsQuery({ ...filters, course }) : null
  const program = useApi<ProgramResp>(courseScope ? null : `/api/v1/aggregates/program?${programQuery}`)
  const metrics = useApi<MetricsResp>(metricsPath ? `/api/v1/aggregates/metrics?${metricsPath}&settings_revision=${thresholdRevision}` : null)
  const courseMap = useApi<CplMapResp>(courseScope && course ? "/api/v1/curriculum/cpl-map" : null)
  const courseName = courseMap.data?.courses.find((item) => item.code === course)?.name
  const followups = useFollowupList<Followup[]>(courseScope ? null : "/api/v1/followups")
  const query = normalizeSearch(params.get("r_q") ?? "")
  const programCpls = searchProgramCpls(program.data?.cpls ?? [], query)
  const allCourseCpls = (metrics.data?.units ?? []).filter((unit) => unit.level === "cpl")
  const courseCpls = matchesDashboardSearch(query, course, courseName)
    ? allCourseCpls
    : allCourseCpls.filter((unit) => matchesDashboardSearch(query, unit.code, unit.title))
  const count = courseScope
    ? metrics.data && { shown: courseCpls.length, total: allCourseCpls.length, noun: "CPL" }
    : program.data && { shown: programCpls.length, total: program.data.cpls.length, noun: "CPL" }
  const pending = catalog.loading || program.loading || metrics.loading || (Boolean(query) && courseMap.loading)

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <DashboardFilters tab="ringkasan" catalog={catalog.data} pending={pending} resultCount={count ?? undefined} />
      {!courseScope && catalog.error && <PanelError message={catalog.error} retry={catalog.retry} />}
      {courseScope ? (
        <DashboardHome course={course} catalog={catalog} metrics={metrics} query={metricsPath} cpls={courseCpls} />
      ) : (
        <ProgramSummary program={program} visibleCpls={programCpls} followups={followups}
          hasImports={catalog.data ? Boolean(catalog.data.courses.length) : undefined} latestSemesterKey={catalog.data?.latest_semester_key} />
      )}
    </div>
  )
}
