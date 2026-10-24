"use client"

import { BarChart, LabelList, LineChart } from "recharts"

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import {
  ChartBar,
  ChartCartesianGrid,
  ChartCell,
  ChartContainer,
  ChartLine,
  ChartReferenceLine,
  ChartTooltip,
  ChartTooltipContent,
  ChartXAxis,
  ChartYAxis,
  type ChartConfig,
} from "@/components/ui/chart"
import { classDashboard, type ClassStudent } from "@/lib/class-dashboard/data"
import { formatMetric } from "@/lib/dashboard-format"

const LETTERS = ["A", "AB", "B", "BC", "C", "D", "E"] as const
const LETTER_FILL: Record<(typeof LETTERS)[number], string> = {
  A: "var(--chart-1)",
  AB: "var(--chart-2)",
  B: "var(--chart-3)",
  BC: "var(--chart-4)",
  C: "var(--chart-5)",
  D: "var(--chart-5)",
  E: "var(--chart-5)",
}

const bentukConfig = {
  classPct: { label: "Rata-rata kelas", color: "var(--chart-1)" },
  studentPct: { label: "Mahasiswa", color: "var(--chart-2)" },
} satisfies ChartConfig

const letterConfig = { count: { label: "Mahasiswa", color: "var(--chart-1)" } } satisfies ChartConfig

const weeklyConfig = {
  classMean: { label: "Rata-rata kelas", color: "var(--chart-1)" },
  student: { label: "Mahasiswa", color: "var(--chart-2)" },
} satisfies ChartConfig

export function ScoreCharts({ student }: { student: ClassStudent | null }) {
  return (
    <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
      <LetterChart />
      <WeightedChart
        title="Ketercapaian bentuk penilaian"
        description="Persen = rata-rata skor / bobot. Garis batas 75%."
        columns={classDashboard.bentuk}
        studentScores={student?.bentuk ?? null}
        studentName={student?.name ?? null}
        reference={75}
        horizontal
      />
      <WeightedChart
        title="Ketercapaian kategori nilai"
        description="Persen = rata-rata skor / bobot. Garis batas 75%."
        columns={classDashboard.kategori}
        studentScores={student?.kategori ?? null}
        studentName={student?.name ?? null}
        reference={75}
      />
      <WeeklyChart student={student} />
    </div>
  )
}

function LetterChart() {
  const { kpis } = classDashboard
  const known = kpis.letters as Record<string, number>
  const rows = LETTERS.map((letter) => {
    const count = known[letter] ?? 0
    return {
      letter,
      count,
      label: `${count} (${formatMetric((count / kpis.n) * 100)}%)`,
    }
  })
  return (
    <Card>
      <CardHeader>
        <CardTitle>Distribusi nilai huruf</CardTitle>
        <CardDescription>A, AB, B, BC, dan nilai di bawahnya.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-2">
        <ChartContainer config={letterConfig} className="aspect-auto h-64 w-full">
          <BarChart data={rows}>
            <ChartCartesianGrid vertical={false} />
            <ChartXAxis dataKey="letter" tickLine={false} axisLine={false} />
            <ChartYAxis allowDecimals={false} tickLine={false} axisLine={false} />
            <ChartTooltip content={<ChartTooltipContent />} />
            <ChartBar dataKey="count" radius={4}>
              {rows.map((row) => (
                <ChartCell key={row.letter} fill={LETTER_FILL[row.letter]} />
              ))}
              <LabelList dataKey="label" position="top" className="fill-muted-foreground text-[10px]" />
            </ChartBar>
          </BarChart>
        </ChartContainer>
        <p className="text-muted-foreground text-xs">
          Warna berurutan chart 1–5 untuk A, AB, B, BC, lalu C ke bawah. Angka di atas batang adalah jumlah dan persen.
        </p>
      </CardContent>
    </Card>
  )
}

function WeightedChart({
  title,
  description,
  columns,
  studentScores,
  studentName,
  reference,
  horizontal = false,
}: {
  title: string
  description: string
  columns: { label: string; weight: number; class_mean: number; pct: number }[]
  studentScores: number[] | null
  studentName: string | null
  reference: number
  horizontal?: boolean
}) {
  const rows = columns.map((column, index) => {
    const studentScore = studentScores?.[index]
    const studentPct =
      studentScore == null ? null : (studentScore / column.weight) * 100
    return {
      label: shortName(column.label),
      full: column.label,
      classPct: column.pct,
      studentPct,
      classLabel: `${formatMetric(column.pct)}% (${formatMetric(column.class_mean, 2)}/${formatWeight(column.weight)})`,
    }
  })
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>
          {description}
          {studentName ? ` Membandingkan ${studentName}.` : ""}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-2">
        <ChartContainer config={bentukConfig} className="aspect-auto h-72 w-full">
          {horizontal ? (
            <BarChart data={rows} layout="vertical" margin={{ right: 96 }}>
              <ChartCartesianGrid horizontal={false} />
              <ChartXAxis type="number" domain={[0, 100]} tickLine={false} axisLine={false} />
              <ChartYAxis type="category" dataKey="label" width={108} tickLine={false} axisLine={false} />
              <ChartTooltip content={<ChartTooltipContent />} />
              <ChartReferenceLine x={reference} stroke="var(--muted-foreground)" />
              <ChartBar dataKey="classPct" fill="var(--color-classPct)" radius={4}>
                <LabelList dataKey="classLabel" position="right" className="fill-muted-foreground text-[10px]" />
              </ChartBar>
              {studentScores ? (
                <ChartBar dataKey="studentPct" fill="var(--color-studentPct)" radius={4} />
              ) : null}
            </BarChart>
          ) : (
            <BarChart data={rows}>
              <ChartCartesianGrid vertical={false} />
              <ChartXAxis dataKey="label" tickLine={false} axisLine={false} />
              <ChartYAxis domain={[0, 100]} tickLine={false} axisLine={false} />
              <ChartTooltip content={<ChartTooltipContent />} />
              <ChartReferenceLine y={reference} stroke="var(--muted-foreground)" />
              <ChartBar dataKey="classPct" fill="var(--color-classPct)" radius={4} />
              {studentScores ? (
                <ChartBar dataKey="studentPct" fill="var(--color-studentPct)" radius={4} />
              ) : null}
            </BarChart>
          )}
        </ChartContainer>
        <ul className="grid gap-1 text-muted-foreground text-xs">
          {rows.map((row) => (
            <li key={row.full}>
              {row.full}: {row.classLabel}
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  )
}

function WeeklyChart({ student }: { student: ClassStudent | null }) {
  const rows = classDashboard.components.map((column, index) => ({
    tick: weekTick(column.week, column.label),
    label: column.label,
    classMean: column.class_mean,
    student: student?.components[index] ?? null,
  }))
  const critical = rows.filter((row) => row.classMean < 68)
  return (
    <Card>
      <CardHeader>
        <CardTitle>Tren komponen mingguan</CardTitle>
        <CardDescription>
          Rata-rata kelas 0–100. Garis batas 70.
          {student ? ` Titik garis kedua adalah ${student.name}.` : ""}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-2">
        <ChartContainer config={weeklyConfig} className="aspect-auto h-72 w-full">
          <LineChart data={rows} margin={{ bottom: 48 }}>
            <ChartCartesianGrid vertical={false} />
            <ChartXAxis dataKey="tick" interval={0} angle={-40} textAnchor="end" height={60} tickLine={false} axisLine={false} />
            <ChartYAxis domain={[0, 100]} tickLine={false} axisLine={false} />
            <ChartTooltip content={<ChartTooltipContent />} />
            <ChartReferenceLine y={70} stroke="var(--muted-foreground)" />
            <ChartLine dataKey="classMean" stroke="var(--color-classMean)" dot={TrendDot} />
            {student ? (
              <ChartLine dataKey="student" stroke="var(--color-student)" dot={false} strokeDasharray="4 4" />
            ) : null}
          </LineChart>
        </ChartContainer>
        <p className="text-muted-foreground text-xs">
          Kritis di bawah 68: {critical.map((row) => `${row.label} ${formatMetric(row.classMean)}`).join(" · ")}.
          Waspada 68–74,9 memakai chart 3. Baik 75 ke atas memakai chart 1.
        </p>
      </CardContent>
    </Card>
  )
}

function TrendDot(props: { cx?: number; cy?: number; payload?: { classMean?: number } }) {
  const { cx, cy, payload } = props
  if (cx == null || cy == null || payload?.classMean == null) return <g />
  const score = payload.classMean
  const fill = score < 68 ? "var(--chart-5)" : score < 75 ? "var(--chart-3)" : "var(--chart-1)"
  return <circle cx={cx} cy={cy} r={4} fill={fill} />
}

function shortName(label: string) {
  const paren = label.match(/\(([^)]+)\)/)
  if (paren) return paren[1]
  return label.length > 14 ? label.split(" ")[0] : label
}

function weekTick(week: string, label: string) {
  const span = week.replace(/^Minggu\s*/, "M")
  const name = label.split(/[\s—–-]/)[0]
  return `${span} ${name}`
}

function formatWeight(weight: number) {
  return formatMetric(weight, Number.isInteger(weight) ? 0 : 2)
}
