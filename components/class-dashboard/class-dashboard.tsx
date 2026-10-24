"use client"

import { useState } from "react"
import Link from "next/link"
import { Upload } from "lucide-react"

import { KpiCards } from "@/components/class-dashboard/kpi-cards"
import { ScoreCharts } from "@/components/class-dashboard/score-charts"
import { StudentTable } from "@/components/class-dashboard/student-table"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { classDashboard } from "@/lib/class-dashboard/data"

const LETTERS = ["Semua", "A", "AB", "B", "BC", "C", "D", "E"] as const

export function ClassDashboard() {
  const [query, setQuery] = useState("")
  const [letter, setLetter] = useState<(typeof LETTERS)[number]>("Semua")
  const [nim, setNim] = useState<string | null>(null)
  const student = classDashboard.students.find((row) => row.nim === nim) ?? null
  const { meta } = classDashboard

  return (
    <div className="flex flex-col gap-4 md:gap-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="flex flex-col gap-2">
          <h1 className="text-2xl font-semibold tracking-tight">Dasbor kelas</h1>
          <div className="flex flex-wrap gap-2">
            <Badge>{meta.nama_mk}</Badge>
            <Badge variant="outline">{meta.kode_mk}</Badge>
            <Badge variant="outline">Kelas {meta.kelas}</Badge>
          </div>
        </div>
        <Button size="sm" asChild>
          <Link href="/import">
            <Upload data-icon="inline-start" />
            Impor
          </Link>
        </Button>
      </div>

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <Input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Cari NIM atau nama"
          aria-label="Cari NIM atau nama"
          className="sm:max-w-xs"
        />
        <Select value={letter} onValueChange={(value) => setLetter(value as (typeof LETTERS)[number])}>
          <SelectTrigger className="w-36" aria-label="Nilai huruf">
            <SelectValue placeholder="Nilai huruf" />
          </SelectTrigger>
          <SelectContent>
            {LETTERS.map((item) => (
              <SelectItem key={item} value={item}>
                {item === "Semua" ? "Semua huruf" : item}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {student ? (
          <Button type="button" variant="outline" size="sm" onClick={() => setNim(null)}>
            Rata-rata kelas
          </Button>
        ) : null}
      </div>
      {student ? (
        <p className="text-muted-foreground text-sm">
          Membandingkan {student.name} ({student.nim}) dengan rata-rata kelas.
        </p>
      ) : null}

      <KpiCards />
      <ScoreCharts student={student} />
      <StudentTable query={query} letter={letter} selectedNim={nim} onSelect={setNim} />
    </div>
  )
}
