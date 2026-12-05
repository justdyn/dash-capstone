import { ListChecks, TriangleAlert, Users, Weight } from "lucide-react"
import type { ReactNode } from "react"

import { Card, CardAction, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { formatMetric } from "@/lib/dashboard-format"
import type { ClassSheet } from "@/lib/types"

const GRID =
  "grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4"

export function KpiCards({ kpis }: { kpis: ClassSheet["kpis"] }) {
  return (
    <section className={GRID}>
      <Kpi icon={Users} label="Total mahasiswa" value={String(kpis.n)}>
        Mahasiswa dengan nilai di batch ini
      </Kpi>
      <Kpi icon={Weight} label="Rata-rata terbobot" value={formatMetric(kpis.weighted_mean, 2)}>
        Median {formatMetric(kpis.weighted_median, 2)} · bobot dari header impor
      </Kpi>
      <Kpi icon={ListChecks} label="Komponen penilaian" value={String(kpis.component_count)}>
        Kolom komponen dari baris 3 file Sim Kurikulum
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
        <CardTitle><h2 className="text-sm">{label}</h2></CardTitle>
        <CardAction><Icon className="size-4 text-muted-foreground" aria-hidden /></CardAction>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col justify-between gap-2">
        <p className="text-4xl tabular-nums tracking-tight">{value}</p>
        <p className="text-end text-muted-foreground text-xs">{children}</p>
      </CardContent>
    </Card>
  )
}
