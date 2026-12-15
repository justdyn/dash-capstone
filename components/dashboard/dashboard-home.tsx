"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { DatabaseIcon } from "lucide-react"

import { AchievementBarChart } from "@/components/dashboard/AchievementBarChart"
import { CplKpiCard } from "@/components/dashboard/CplKpiCard"
import { DataBanners } from "@/components/dashboard/DataBanners"
import { GapTable } from "@/components/dashboard/GapTable"
import { FollowupPanel } from "@/components/followups/FollowupPanel"
import { CreateFollowupButton } from "@/components/followups/followup-sheet"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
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
import { apiGet } from "@/lib/api"
import type { Contributor, FiltersRead, MetricsResp, UnitMetric } from "@/lib/types"

export function DashboardHome({ course, catalog, metrics, query, cpls }: {
  course: string
  catalog: ReturnType<typeof useApi<FiltersRead>>
  metrics: ReturnType<typeof useApi<MetricsResp>>
  query: string | null
  cpls: UnitMetric[]
}) {
  const { filters, setFilter } = useFilters()
  const { user } = useSession()
  const [tops, setTops] = useState<{ key: string; rows: Record<string, string> }>({
    key: "",
    rows: {},
  })

  const belumKey = (metrics.data?.units ?? [])
    .filter((unit) => unit.level === "cpl")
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

  const failed = catalog.error ?? (query ? metrics.error : null)
  const retry = catalog.error ? catalog.retry : metrics.retry

  return (
    <div className="flex flex-col gap-4 md:gap-6">
      {catalog.loading && !catalog.data ? <Skeleton className="h-16 w-full" /> : null}
      {failed ? (
        <Alert>
          <AlertTitle>Gagal memuat</AlertTitle>
          <AlertDescription className="flex flex-col items-start gap-2">
            Data belum dapat dimuat. Coba lagi atau hubungi Admin prodi jika masalah berlanjut.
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
            <EmptyTitle>Belum ada data impor</EmptyTitle>
            <EmptyDescription>Capaian dihitung dari MK yang sudah diimpor saja.</EmptyDescription>
          </EmptyHeader>
          {user?.role === "admin" && <EmptyContent><Button asChild size="sm"><Link href="/import">Impor nilai</Link></Button></EmptyContent>}
        </Empty>
      ) : null}
      {metrics.loading && !metrics.data ? <Skeleton className="h-40 w-full" /> : null}
      {metrics.data ? (
        <>
          <DataBanners
            official={metrics.data.params.is_official}
            mappingStatus={metrics.data.mapping_status}
            estimatedCourses={metrics.data.mapping_status === "ESTIMASI" ? [course] : []}
            courseCount={1}
            formulaVersion={metrics.data.formula_version}
          />
          {cpls.length === 0 ? (
            <Empty className="border">
              <EmptyHeader>
                <EmptyTitle>Belum ada data CPL untuk filter ini</EmptyTitle>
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
                    action={user?.role === "admin" ? (code) => <CreateFollowupButton cpl={code} course={course} semester={filters.semester} /> : undefined}
                    onOpen={(code) => setFilter("cpl", code)}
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
              <FollowupPanel course={course} openOnly />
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
