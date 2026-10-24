"use client"

import { useState } from "react"
import { LineChart } from "recharts"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
  ChartCartesianGrid,
  ChartContainer,
  ChartLine,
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
import type { TrendPoint } from "@/lib/types"

const config = {
  pct: { label: "% capaian", color: "var(--chart-1)" },
  rata: { label: "Rata skor", color: "var(--chart-3)" },
} satisfies ChartConfig

export function TrendChart({ points, line }: { points: TrendPoint[]; line: number }) {
  const [asTable, setAsTable] = useState(false)
  const [showMean, setShowMean] = useState(false)
  const semesters = new Set(points.map((point) => point.semester))
  const rows = points.map((point) => ({
    semester: point.semester,
    pct: point.pct_capai,
    rata: point.rata_skor,
  }))
  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
        <CardTitle>Tren</CardTitle>
        <div className="flex gap-2">
          <Button type="button" variant="outline" size="sm" onClick={() => setShowMean((value) => !value)}>
            {showMean ? "Tampilkan % capaian" : "Tampilkan rata skor"}
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={() => setAsTable((value) => !value)}>
            {asTable ? "Tampilkan sebagai grafik" : "Tampilkan sebagai tabel"}
          </Button>
        </div>
      </CardHeader>
      <CardContent className="flex flex-col gap-2">
        {semesters.size < 4 ? (
          <p className="text-sm text-muted-foreground">Kurang dari 4 semester. Tren masih pendek.</p>
        ) : null}
        {asTable ? (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Semester</TableHead>
                <TableHead className="text-right">% capaian</TableHead>
                <TableHead className="text-right">Rata skor</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.semester}>
                  <TableCell>{row.semester}</TableCell>
                  <TableCell className="text-right font-mono">{formatMetric(row.pct)}</TableCell>
                  <TableCell className="text-right font-mono">{formatMetric(row.rata, 2)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        ) : (
          <ChartContainer config={config} className="aspect-auto h-64 w-full">
            <LineChart data={rows}>
              <ChartCartesianGrid vertical={false} />
              <ChartXAxis dataKey="semester" tickLine={false} axisLine={false} />
              <ChartYAxis domain={[0, 100]} tickLine={false} axisLine={false} />
              <ChartTooltip content={<ChartTooltipContent />} />
              {showMean ? null : <ChartReferenceLine y={line} stroke="var(--chart-2)" />}
              <ChartLine
                dataKey={showMean ? "rata" : "pct"}
                stroke="var(--color-pct)"
                dot={false}
              />
            </LineChart>
          </ChartContainer>
        )}
      </CardContent>
    </Card>
  )
}
