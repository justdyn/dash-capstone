"use client"

import { LineChart } from "recharts"

import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { SectionLink } from "@/components/dashboard/section-card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import {
  ChartCartesianGrid,
  ChartContainer,
  ChartLine,
  ChartLegend,
  ChartLegendContent,
  ChartReferenceLine,
  ChartTooltip,
  ChartTooltipContent,
  ChartXAxis,
  ChartYAxis,
  type ChartConfig,
} from "@/components/ui/chart"
import { formatMetric } from "@/lib/dashboard-format"
import type { ClassSheet } from "@/lib/types"

const config = {
  classMean: { label: "Rata-rata kelas", color: "var(--chart-1)" },
  student: { label: "Mahasiswa terpilih", color: "var(--chart-2)" },
} satisfies ChartConfig

export function ScoreCharts({
  sheet,
  student,
  showStudentsLink,
}: {
  sheet: ClassSheet
  student: ClassSheet["students"][number] | null
  showStudentsLink: boolean
}) {
  const rows = sheet.components.map((column, index) => ({
    tick:
      column.label.length > 14 ? column.label.slice(0, 14) + "…" : column.label,
    label: column.label,
    classMean: column.class_mean,
    student: student?.components[index] ?? null,
  }))
  const critical = rows.filter(
    (row) => row.classMean != null && row.classMean < 70
  )
  return (
    <Card>
      <CardHeader>
        <CardTitle><h2 className="text-sm">Rata-rata per komponen</h2></CardTitle>
        {showStudentsLink && <CardAction><SectionLink href="#mahasiswa-kelas">Lihat mahasiswa</SectionLink></CardAction>}
        <CardDescription>
          Skor 0–100 menurut urutan kolom impor. Garis batas 70.
          {student ? ` Garis putus-putus adalah ${student.name}.` : ""}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-2">
        <ChartContainer config={config} className="aspect-auto h-72 w-full">
          <LineChart accessibilityLayer data={rows} margin={{ bottom: 8 }}>
            <ChartCartesianGrid vertical={false} />
            <ChartXAxis
              dataKey="tick"
              minTickGap={10}
              angle={-40}
              textAnchor="end"
              height={60}
              tickLine={false}
              axisLine={false}
            />
            <ChartYAxis domain={[0, 100]} tickLine={false} axisLine={false} />
            <ChartTooltip cursor={false} content={<ChartTooltipContent hideIndicator labelFormatter={(_, payload) => payload[0]?.payload?.label} formatter={(value, key) => `${config[key as keyof typeof config]?.label}: ${formatMetric(Number(value))}`} />} />
            <ChartLegend verticalAlign="top" content={<ChartLegendContent className="justify-start" />} />
            <ChartReferenceLine y={70} stroke="var(--muted-foreground)" strokeDasharray="8 3" />
            <ChartLine dataKey="classMean" stroke="var(--color-classMean)" isAnimationActive={false} />
            {student ? (
              <ChartLine
                dataKey="student"
                stroke="var(--color-student)"
                dot={false}
                isAnimationActive={false}
                strokeDasharray="4 4"
              />
            ) : null}
          </LineChart>
        </ChartContainer>
        <details>
          <summary className="w-fit cursor-pointer rounded-sm py-1 text-sm underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-ring">Lihat tabel komponen</summary>
          <Table>
            <TableHeader><TableRow><TableHead>Komponen</TableHead><TableHead>Rata-rata kelas</TableHead>{student && <TableHead>{student.name}</TableHead>}</TableRow></TableHeader>
            <TableBody>{rows.map((row, index) => (
              <TableRow key={sheet.components[index].id}>
                <TableCell className="whitespace-normal">{row.label}</TableCell>
                <TableCell className="tabular-nums">{formatMetric(row.classMean)}</TableCell>
                {student && <TableCell className="tabular-nums">{formatMetric(row.student)}</TableCell>}
              </TableRow>
            ))}</TableBody>
          </Table>
        </details>
        <p className="text-xs text-muted-foreground">
          {critical.length
            ? `Di bawah 70: ${critical.map((row) => `${row.label} ${formatMetric(row.classMean)}`).join(" · ")}.`
            : "Semua komponen rata-rata 70 ke atas."}{" "}
          Nilai huruf, bentuk, dan kategori penilaian tidak tersimpan saat
          impor, jadi tidak ditampilkan.
        </p>
      </CardContent>
    </Card>
  )
}
