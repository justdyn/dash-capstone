"use client"

import { useParams } from "next/navigation"

import { AssessmentTable, ContributorTable } from "@/components/dashboard/ContributorTable"
import { DataBanners } from "@/components/dashboard/DataBanners"
import { ScoreHistogram } from "@/components/dashboard/ScoreHistogram"
import { SensitivityTable } from "@/components/dashboard/SensitivityTable"
import { TrendChart } from "@/components/dashboard/TrendChart"
import { FollowupPanel } from "@/components/followups/FollowupPanel"
import { FilterBar } from "@/components/layout/FilterBar"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { useApi } from "@/hooks/use-api"
import { useFilters } from "@/hooks/use-filters"
import { formatMetric, metricsQuery } from "@/lib/dashboard-format"
import type {
  Contributor,
  DistributionResp,
  FiltersRead,
  MetricsResp,
  SensitivityResp,
  TrendPoint,
} from "@/lib/types"

export function CplDrilldown() {
  const params = useParams<{ code: string }>()
  const code = decodeURIComponent(params.code)
  const { filters, setFilter } = useFilters()
  const catalog = useApi<FiltersRead>("/api/v1/filters")
  const query = metricsQuery(filters)
  const scope = query ?? ""
  const trendQuery = filters.course
    ? new URLSearchParams({
        course_code: filters.course,
        ...(filters.class ? { class_section: filters.class } : {}),
        ...(filters.angkatan ? { angkatan: filters.angkatan } : {}),
      }).toString()
    : null
  const metrics = useApi<MetricsResp>(query ? `/api/v1/aggregates/metrics?${query}` : null)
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
    filters.course
      ? `/api/v1/aggregates/cpl/${encodeURIComponent(code)}/sensitivity?${trendQuery}`
      : null
  )
  const error = metrics.error ?? trend.error ?? contributors.error ?? distribution.error ?? sensitivity.error
  const points = (trend.data ?? []).filter((point) => point.code === code)

  return (
    <div className="flex flex-col gap-4 md:gap-6">
      <h1 className="text-2xl font-semibold tracking-tight">
        <span className="font-mono">{code}</span>
      </h1>
      <FilterBar filters={filters} options={catalog.data} onChange={setFilter} />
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
      {!filters.course ? (
        <p className="text-sm text-muted-foreground">Pilih mata kuliah.</p>
      ) : null}
      {metrics.loading && !metrics.data ? <Skeleton className="h-24 w-full" /> : null}
      {metrics.data ? (
        <>
          <p className="text-sm text-muted-foreground">
            ambang: skor ≥ {metrics.data.params.skor_min}, proporsi ≥{" "}
            {formatMetric(metrics.data.params.proporsi_min * 100, 0)}%
            {sensitivity.data?.semester ? ` · sensitivitas ${sensitivity.data.semester}` : ""}
          </p>
          <DataBanners official={metrics.data.params.is_official} />
          <TrendChart points={points} line={metrics.data.params.proporsi_min * 100} />
        </>
      ) : null}
      <Card>
        <CardHeader>
          <CardTitle>Kontributor</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {contributors.loading && !contributors.data ? <Skeleton className="h-24 w-full" /> : null}
          {contributors.data ? <ContributorTable rows={contributors.data} /> : null}
          {contributors.data ? <AssessmentTable rows={contributors.data} /> : null}
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Sebaran skor</CardTitle>
        </CardHeader>
        <CardContent>
          {distribution.data ? <ScoreHistogram data={distribution.data} /> : null}
          {distribution.data && distribution.data.bins.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Data terlalu sedikit (n {distribution.data.n}). Histogram disembunyikan.
            </p>
          ) : null}
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Sensitivitas</CardTitle>
        </CardHeader>
        <CardContent>
          {sensitivity.data ? <SensitivityTable data={sensitivity.data} /> : null}
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Tindak lanjut</CardTitle>
        </CardHeader>
        <CardContent>
          <FollowupPanel course={filters.course} cpl={code} />
        </CardContent>
      </Card>
    </div>
  )
}
