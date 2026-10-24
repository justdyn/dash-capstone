"use client"

import { useEffect, useState } from "react"
import { useSearchParams } from "next/navigation"
import { DatabaseIcon } from "lucide-react"

import { AchievementBarChart } from "@/components/dashboard/AchievementBarChart"
import { CplKpiCard } from "@/components/dashboard/CplKpiCard"
import { DataBanners } from "@/components/dashboard/DataBanners"
import { GapTable } from "@/components/dashboard/GapTable"
import { FollowupPanel } from "@/components/followups/FollowupPanel"
import { FilterBar } from "@/components/layout/FilterBar"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty"
import { Skeleton } from "@/components/ui/skeleton"
import { useApi } from "@/hooks/use-api"
import { useFilters } from "@/hooks/use-filters"
import { apiGet } from "@/lib/api"
import { metricsQuery } from "@/lib/dashboard-format"
import type { Contributor, FiltersRead, MetricsResp } from "@/lib/types"

export function DashboardHome() {
  const params = useSearchParams()
  const { filters, setFilter } = useFilters()
  const catalog = useApi<FiltersRead>("/api/v1/filters")
  const query = metricsQuery(filters)
  const metrics = useApi<MetricsResp>(query ? `/api/v1/aggregates/metrics?${query}` : null)
  const [tops, setTops] = useState<{ key: string; rows: Record<string, string> }>({
    key: "",
    rows: {},
  })

  useEffect(() => {
    const first = catalog.data?.courses[0]
    if (!filters.course && first) setFilter("course", first)
  }, [catalog.data, filters.course, setFilter])

  const cpls = (metrics.data?.units ?? []).filter((unit) => unit.level === "cpl")
  const belumKey = cpls
    .filter((unit) => unit.status === "BELUM")
    .map((unit) => unit.code)
    .join(",")

  const topKey = query && belumKey ? `${query}|${belumKey}` : ""
  const topRows = tops.key === topKey ? tops.rows : {}

  useEffect(() => {
    if (!topKey || !query) return
    const ac = new AbortController()
    const codes = belumKey.split(",")
    Promise.all(
      codes.map(async (code) => {
        const rows = await apiGet<Contributor[]>(
          `/api/v1/aggregates/cpl/${encodeURIComponent(code)}/contributors?${query}`,
          ac.signal
        )
        return [code, rows[0]?.code ?? ""] as const
      })
    )
      .then((pairs) => {
        if (!ac.signal.aborted) setTops({ key: topKey, rows: Object.fromEntries(pairs) })
      })
      .catch(() => {
        if (!ac.signal.aborted) setTops({ key: topKey, rows: {} })
      })
    return () => ac.abort()
  }, [belumKey, query, topKey])

  const share = params.toString() ? `?${params.toString()}` : ""
  const failed = catalog.error ?? (query ? metrics.error : null)
  const retry = catalog.error ? catalog.retry : metrics.retry

  return (
    <div className="flex flex-col gap-4 md:gap-6">
      <h1 className="text-2xl font-semibold tracking-tight">Dasbor</h1>
      {catalog.loading && !catalog.data ? <Skeleton className="h-16 w-full" /> : null}
      <FilterBar filters={filters} options={catalog.data} onChange={setFilter} />
      {failed ? (
        <Alert>
          <AlertTitle>Gagal memuat</AlertTitle>
          <AlertDescription className="flex flex-col items-start gap-2">
            {failed}
            <Button type="button" variant="outline" size="sm" onClick={retry}>
              Coba lagi
            </Button>
          </AlertDescription>
        </Alert>
      ) : null}
      {!catalog.loading && catalog.data && catalog.data.courses.length === 0 ? (
        <Empty className="border">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <DatabaseIcon />
            </EmptyMedia>
            <EmptyTitle>Belum ada data. Impor dulu.</EmptyTitle>
            <EmptyDescription>Capaian dihitung dari MK yang sudah diimpor saja.</EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : null}
      {metrics.loading && !metrics.data ? <Skeleton className="h-40 w-full" /> : null}
      {metrics.data ? (
        <>
          <DataBanners official={metrics.data.params.is_official} />
          {cpls.length === 0 ? (
            <Empty className="border">
              <EmptyHeader>
                <EmptyTitle>Belum ada data. Impor dulu.</EmptyTitle>
              </EmptyHeader>
            </Empty>
          ) : (
            <>
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {cpls.map((unit) => (
                  <CplKpiCard key={unit.code} unit={unit} params={metrics.data!.params} />
                ))}
              </div>
              <AchievementBarChart units={cpls} line={metrics.data.params.proporsi_min * 100} />
              <Card>
                <CardHeader>
                  <CardTitle>CPL belum tercapai</CardTitle>
                </CardHeader>
                <CardContent>
                  <GapTable
                    query={share}
                    rows={cpls
                      .filter((unit) => unit.status === "BELUM")
                      .map((unit) => ({
                        code: unit.code,
                        pct: unit.pct_capai,
                        status: unit.status,
                        contributor: topRows[unit.code] || null,
                      }))}
                  />
                </CardContent>
              </Card>
            </>
          )}
          <Card>
            <CardHeader>
              <CardTitle>Tindak lanjut terbuka</CardTitle>
            </CardHeader>
            <CardContent>
              <FollowupPanel course={filters.course} openOnly />
            </CardContent>
          </Card>
          <p className="text-sm text-muted-foreground">
            Capaian dihitung dari MK yang sudah diimpor saja.
          </p>
        </>
      ) : null}
    </div>
  )
}
