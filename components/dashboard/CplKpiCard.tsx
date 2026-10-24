import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { StatusBadge } from "@/components/dashboard/StatusBadge"
import { formatMetric } from "@/lib/dashboard-format"
import type { MetricParams, UnitMetric } from "@/lib/types"

export function CplKpiCard({ unit, params }: { unit: UnitMetric; params: MetricParams }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="font-mono text-base">{unit.code}</CardTitle>
        <CardDescription>{unit.title}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-1 text-sm">
        <p className="font-mono text-2xl tabular-nums">
          {unit.pct_capai == null ? "—" : `${formatMetric(unit.pct_capai)}%`}
        </p>
        <StatusBadge status={unit.status} />
        <p>Rata skor {formatMetric(unit.rata_skor, 2)}</p>
        <p>n {unit.n}</p>
        <p className="text-muted-foreground">
          ambang: skor ≥ {params.skor_min}, proporsi ≥ {formatMetric(params.proporsi_min * 100, 0)}%
        </p>
      </CardContent>
    </Card>
  )
}
