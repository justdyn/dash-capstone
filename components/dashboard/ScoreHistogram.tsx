"use client"

import { useState } from "react"
import { BarChart } from "recharts"

import { Button } from "@/components/ui/button"
import {
  ChartBar,
  ChartCartesianGrid,
  ChartContainer,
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
import type { DistributionResp } from "@/lib/types"

const config = { count: { label: "Jumlah", color: "var(--chart-1)" } } satisfies ChartConfig

export function ScoreHistogram({ data }: { data: DistributionResp }) {
  const [asTable, setAsTable] = useState(false)
  if (data.bins.length === 0) return null
  const rows = data.bins.map((bin) => ({ label: `${bin.lo}–${bin.hi}`, count: bin.count }))
  return (
    <div className="flex flex-col gap-2">
      <h3 className="text-sm font-medium">Sebaran skor</h3>
      <Button type="button" variant="outline" size="sm" className="self-end" onClick={() => setAsTable((v) => !v)}>
        {asTable ? "Tampilkan sebagai grafik" : "Tampilkan sebagai tabel"}
      </Button>
      {asTable ? (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Rentang</TableHead>
              <TableHead className="text-right">Jumlah</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => (
              <TableRow key={row.label}>
                <TableCell>{row.label}</TableCell>
                <TableCell className="text-right font-mono">{row.count}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      ) : (
        <ChartContainer config={config} className="aspect-auto h-56 w-full">
          <BarChart accessibilityLayer data={rows}>
            <ChartCartesianGrid vertical={false} />
            <ChartXAxis dataKey="label" tickLine={false} axisLine={false} />
            <ChartYAxis allowDecimals={false} tickLine={false} axisLine={false} />
            <ChartTooltip cursor={false} content={<ChartTooltipContent hideIndicator formatter={(value) => Number(value).toLocaleString("id-ID")} />} />
            <ChartBar dataKey="count" fill="var(--color-count)" radius={4} isAnimationActive={false} />
          </BarChart>
        </ChartContainer>
      )}
      {!asTable && <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground"><span>Rentang skor</span><span>Jumlah mahasiswa</span><span className="inline-flex items-center gap-1"><span className="size-3 rounded-sm bg-chart-1" aria-hidden="true" />Jumlah</span></div>}
    </div>
  )
}
