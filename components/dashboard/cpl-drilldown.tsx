"use client"

import { AssessmentTable, ContributorTable } from "@/components/dashboard/ContributorTable"
import { DataBanners } from "@/components/dashboard/DataBanners"
import { SectionCard } from "@/components/dashboard/section-card"
import { ScoreHistogram } from "@/components/dashboard/ScoreHistogram"
import { SensitivityTable } from "@/components/dashboard/SensitivityTable"
import { TrendChart } from "@/components/dashboard/TrendChart"
import { FollowupPanel } from "@/components/followups/FollowupPanel"
import { CreateFollowupButton, useFollowupList } from "@/components/followups/followup-sheet"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { useApi } from "@/hooks/use-api"
import { useFilters } from "@/hooks/use-filters"
import { useOfficialSettings } from "@/components/dashboard/threshold-settings"
import { formatMetric, metricsQuery } from "@/lib/dashboard-format"
import { PpeppSummary } from "@/components/followups/ppepp-summary"
import type {
  Followup,
  Contributor,
  DistributionResp,
  MetricsResp,
  ProgramResp,
  SensitivityResp,
  TrendPoint,
} from "@/lib/types"

export function CplDrilldown({ code, courseOverride }: { code: string; courseOverride?: string }) {
  const { filters: summary, params } = useFilters()
  const filters = courseOverride ? {
    course: courseOverride,
    semester: params.get("tab") === "kelas" ? params.get("k_semester") ?? "" : "",
    class: params.get("tab") === "kelas" ? params.get("k_class") ?? "" : "",
    angkatan: "",
  } : summary
  const { thresholdRevision } = useOfficialSettings()
  const programQuery = new URLSearchParams()
  if (thresholdRevision) programQuery.set("settings_revision", String(thresholdRevision))
  if (filters.semester) programQuery.set("semester", filters.semester)
  if (filters.angkatan) programQuery.set("angkatan", filters.angkatan)
  const program = useApi<ProgramResp>(filters.course ? null : `/api/v1/aggregates/program?${programQuery}`)
  const course = filters.course || program.data?.cpls.find((item) => item.code === code)?.contributors[0]?.course_code || ""
  const query = metricsQuery({ ...filters, course })
  const scope = query ? `${query}&settings_revision=${thresholdRevision}` : ""
  const trendQuery = course
    ? new URLSearchParams({
        course_code: course,
        settings_revision: String(thresholdRevision),
        ...(filters.class ? { class_section: filters.class } : {}),
        ...(filters.angkatan ? { angkatan: filters.angkatan } : {}),
      }).toString()
    : null
  const metrics = useApi<MetricsResp>(scope ? `/api/v1/aggregates/metrics?${scope}` : null)
  const trend = useApi<TrendPoint[]>(
    trendQuery ? `/api/v1/aggregates/metrics/trend?${trendQuery}` : null
  )
  const contributors = useApi<Contributor[]>(
    scope ? `/api/v1/aggregates/cpl/${encodeURIComponent(code)}/contributors?${scope}` : null
  )
  const distribution = useApi<DistributionResp>(
    scope ? `/api/v1/aggregates/cpl/${encodeURIComponent(code)}/distribution?${scope}` : null
  )
  const sensitivity = useApi<SensitivityResp>(
    course
      ? `/api/v1/aggregates/cpl/${encodeURIComponent(code)}/sensitivity?${trendQuery}`
      : null
  )
  const error = program.error ?? metrics.error ?? trend.error ?? contributors.error ?? distribution.error ?? sensitivity.error
  const points = (trend.data ?? []).filter((point) => point.code === code)
  const followups = useFollowupList<Followup[]>(
    course ? `/api/v1/followups?cpl=${encodeURIComponent(code)}&course=${encodeURIComponent(course)}` : null
  )
  const markers = (followups.data ?? []).flatMap((f) => [
    { semester: f.semester, label: "TL dibuat" },
    { semester: f.semester_target, label: "Target TL" },
  ])

  return (
    <div className="flex flex-col gap-4 md:gap-6">
      {error ? (
        <Alert>
          <AlertTitle>Gagal memuat</AlertTitle>
          <AlertDescription className="flex flex-col items-start gap-2">
            {error}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                if (program.error) program.retry()
                if (metrics.error) metrics.retry()
                if (trend.error) trend.retry()
                if (contributors.error) contributors.retry()
                if (distribution.error) distribution.retry()
                if (sensitivity.error) sensitivity.retry()
              }}
            >
              Coba lagi
            </Button>
          </AlertDescription>
        </Alert>
      ) : null}
      {!course && !program.loading && !error ? (
        <p className="text-sm text-muted-foreground">Pilih mata kuliah untuk melihat rincian CPL.</p>
      ) : null}
      {program.loading || metrics.loading ? <Skeleton className="h-24 w-full" /> : null}
      {metrics.data ? (
        <>
          <p className="text-sm text-muted-foreground">
            {course} · skor minimum {metrics.data.params.skor_min} · ambang{" "}
            {formatMetric(metrics.data.params.proporsi_min * 100, 0)}%
            {sensitivity.data?.semester ? ` · sensitivitas ${sensitivity.data.semester}` : ""}
          </p>
          <DataBanners
            official={metrics.data.params.is_official}
            mappingStatus={metrics.data.mapping_status}
            estimatedCourses={metrics.data.mapping_status === "ESTIMASI" ? [course] : []}
            courseCount={1}
            formulaVersion={metrics.data.formula_version}
          />
          {metrics.data.units.some((unit) => unit.level === "cpl" && unit.code === code && unit.status === "BELUM") && (
            <CreateFollowupButton cpl={code} course={course} semester={filters.semester} />
          )}
          <PpeppSummary
            code={code}
            course={course}
            unit={metrics.data.units.find((u) => u.level === "cpl" && u.code === code) ?? null}
            params={metrics.data.params}
            mappingStatus={metrics.data.mapping_status}
            followups={followups.data ?? []}
          />
          <TrendChart points={points} line={metrics.data.params.proporsi_min * 100} markers={markers} />
        </>
      ) : null}
      <SectionCard title="Kontributor">
        <div className="flex min-w-0 flex-col gap-4">
          {contributors.loading && !contributors.data ? <Skeleton className="h-24 w-full" /> : null}
          {contributors.data ? <ContributorTable rows={contributors.data} /> : null}
          {contributors.data ? <AssessmentTable rows={contributors.data} /> : null}
        </div>
      </SectionCard>
      <SectionCard title="Sebaran skor">
          {distribution.data ? <ScoreHistogram data={distribution.data} /> : null}
          {distribution.data && distribution.data.bins.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Data terlalu sedikit (n {distribution.data.n}). Histogram disembunyikan.
            </p>
          ) : null}
      </SectionCard>
      <SectionCard title="Sensitivitas">
          {sensitivity.data ? <SensitivityTable data={sensitivity.data} /> : null}
      </SectionCard>
      <SectionCard title="Tindak lanjut">
        <FollowupPanel course={course} cpl={code} />
      </SectionCard>
    </div>
  )
}
