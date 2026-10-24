import { Award, TriangleAlert, Users, Weight } from "lucide-react"
import type { ReactNode } from "react"

import { Card, CardContent, CardDescription, CardHeader } from "@/components/ui/card"
import { classDashboard } from "@/lib/class-dashboard/data"
import { formatMetric } from "@/lib/dashboard-format"

const GRID =
  "grid grid-cols-1 gap-4 *:data-[slot=card]:bg-linear-to-t *:data-[slot=card]:from-primary/5 *:data-[slot=card]:to-card *:data-[slot=card]:shadow-xs md:grid-cols-2 xl:grid-cols-4 dark:*:data-[slot=card]:bg-card"

export function KpiCards() {
  const { kpis } = classDashboard
  return (
    <section className={GRID}>
      <Kpi icon={Users} label="Total mahasiswa" value={String(kpis.n)}>
        {formatMetric(kpis.lulus_pct, 0)}% lulus · {formatMetric(kpis.high_letter_pct)}% nilai A atau AB
      </Kpi>
      <Kpi icon={Weight} label="Rata-rata terbobot" value={formatMetric(kpis.weighted_mean, 2)}>
        Median {formatMetric(kpis.weighted_median, 2)} · rata Sheet 1 {formatMetric(kpis.sheet1_mean, 2)}
      </Kpi>
      <Kpi icon={Award} label="Bentuk penilaian" value={`${formatMetric(kpis.bentuk_high.pct)}%`}>
        Tertinggi {kpis.bentuk_high.label} · terendah {kpis.bentuk_low.label} {formatMetric(kpis.bentuk_low.pct)}%
      </Kpi>
      <Kpi icon={TriangleAlert} label="Peringatan" value={`${kpis.components_below_70}/${kpis.component_count}`}>
        {kpis.components_below_70} dari {kpis.component_count} komponen di bawah 70 · {kpis.low_score_students} mahasiswa punya komponen ≤ 25
      </Kpi>
    </section>
  )
}

function Kpi({
  icon: Icon,
  label,
  value,
  children,
}: {
  icon: typeof Users
  label: string
  value: string
  children: ReactNode
}) {
  return (
    <Card>
      <CardHeader>
        <CardDescription className="flex items-center gap-2">
          <span className="flex size-7 items-center justify-center rounded-lg border bg-muted text-muted-foreground">
            <Icon className="size-4" />
          </span>
          {label}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-1">
        <p className="font-medium text-3xl tabular-nums leading-none tracking-tight">{value}</p>
        <p className="text-muted-foreground text-xs">{children}</p>
      </CardContent>
    </Card>
  )
}
