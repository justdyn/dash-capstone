"use client"

import { useState } from "react"
import { BarChart } from "recharts"

import { StatusBadge } from "@/components/dashboard/StatusBadge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
  ChartBar,
  ChartCartesianGrid,
  ChartContainer,
  ChartReferenceLine,
  ChartTooltip,
  ChartTooltipContent,
  ChartXAxis,
  ChartYAxis,
  type ChartConfig,
} from "@/components/ui/chart"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { formatMetric } from "@/lib/dashboard-format"
import type { UnitMetric } from "@/lib/types"

const config = {
  pct: { label: "% capaian", color: "var(--chart-1)" },
} satisfies ChartConfig

export function AchievementBarChart({
  units,
  line,
}: {
  units: UnitMetric[]
  line: number
}) {
  const [asTable, setAsTable] = useState(false)
  const rows = units.map((unit) => ({
    code: unit.code,
    pct: unit.pct_capai,
    status: unit.status,
  }))
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-2">
        <CardTitle>Capaian CPL</CardTitle>
        <Button type="button" variant="outline" size="sm" onClick={() => setAsTable((value) => !value)}>
          {asTable ? "Tampilkan sebagai grafik" : "Tampilkan sebagai tabel"}
        </Button>
      </CardHeader>
      <CardContent>
        {asTable ? (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>CPL</TableHead>
                <TableHead className="text-right">% capaian</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.code}>
                  <TableCell className="font-mono">{row.code}</TableCell>
                  <TableCell className="text-right font-mono">{formatMetric(row.pct)}</TableCell>
                  <TableCell>
                    <StatusBadge status={row.status} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        ) : (
          <>
          <ChartContainer config={config} className="aspect-auto h-64 w-full">
            <BarChart accessibilityLayer data={rows}>
              <ChartCartesianGrid vertical={false} />
              <ChartXAxis dataKey="code" tickLine={false} axisLine={false} />
              <ChartYAxis domain={[0, 100]} tickLine={false} axisLine={false} />
              <ChartTooltip cursor={false} content={<ChartTooltipContent hideIndicator formatter={(value) => Number(value).toLocaleString("id-ID")} />} />
              <ChartReferenceLine y={line} stroke="var(--muted-foreground)" strokeDasharray="6 3" />
              <ChartBar dataKey="pct" fill="var(--color-pct)" radius={4} isAnimationActive={false} />
            </BarChart>
          </ChartContainer>
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 text-xs text-muted-foreground">
            <span>CPL · % capaian</span>
            <span className="inline-flex items-center gap-2"><span className="size-3 rounded-sm bg-chart-1" aria-hidden="true" /><span>% capaian</span>{units.some((unit) => unit.status === "BELUM") && <StatusBadge status="BELUM" />}</span>
          </div>
          </>
        )}
      </CardContent>
    </Card>
  )
}
