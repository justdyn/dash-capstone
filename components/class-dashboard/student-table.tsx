"use client"

import { useState } from "react"

import { Badge } from "@/components/ui/badge"
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/components/ui/empty"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { classDashboard, type ClassStudent } from "@/lib/class-dashboard/data"
import { formatMetric } from "@/lib/dashboard-format"

type View = "semua" | "outlier" | "selisih"

// ponytail: gap >= 5 marks a sheet mismatch worth checking; drop to 1 if every rounding gap should be flagged
const GAP = 5

export function StudentTable({
  query,
  letter,
  selectedNim,
  onSelect,
}: {
  query: string
  letter: string
  selectedNim: string | null
  onSelect: (nim: string) => void
}) {
  const [view, setView] = useState<View>("semua")
  const [openNim, setOpenNim] = useState<string | null>(null)
  const needle = query.trim().toLowerCase()
  const filtered = classDashboard.students.filter((student) => {
    const matchesQuery =
      needle.length === 0 ||
      student.nim.includes(needle) ||
      student.name.toLowerCase().includes(needle)
    const matchesLetter = letter === "Semua" || student.letter === letter
    if (!matchesQuery || !matchesLetter) return false
    if (view === "outlier") return student.components.some((score) => score <= 25)
    return true
  })
  const rows =
    view === "selisih"
      ? filtered.toSorted(
          (a, b) =>
            Math.abs(b.total_sheet1 - b.total_bentuk) - Math.abs(a.total_sheet1 - a.total_bentuk)
        )
      : filtered

  return (
    <section className="flex flex-col gap-3">
      <ToggleGroup
        type="single"
        variant="outline"
        size="sm"
        spacing={0}
        value={view}
        onValueChange={(value) => {
          if (value === "semua" || value === "outlier" || value === "selisih") setView(value)
        }}
      >
        <ToggleGroupItem value="semua">Semua mahasiswa</ToggleGroupItem>
        <ToggleGroupItem value="outlier">Perlu perhatian</ToggleGroupItem>
        <ToggleGroupItem value="selisih">Selisih total</ToggleGroupItem>
      </ToggleGroup>
      {rows.length === 0 ? (
        <Empty className="border">
          <EmptyHeader>
            <EmptyTitle>Tidak ada mahasiswa</EmptyTitle>
            <EmptyDescription>Ubah pencarian atau filter nilai huruf.</EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <div className="overflow-x-auto rounded-xl ring-1 ring-foreground/10">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>No</TableHead>
                <TableHead>NIM</TableHead>
                <TableHead>Nama</TableHead>
                <TableHead>Huruf</TableHead>
                <TableHead className="text-right">Total Sheet 1</TableHead>
                <TableHead className="text-right">Total bentuk</TableHead>
                {view === "selisih" ? <TableHead className="text-right">Selisih</TableHead> : null}
                {view === "outlier" ? <TableHead className="text-right">Komponen ≤ 25</TableHead> : null}
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((student) => (
                <StudentRows
                  key={student.nim}
                  student={student}
                  view={view}
                  selected={student.nim === selectedNim}
                  open={student.nim === openNim}
                  onSelect={onSelect}
                  onToggle={() => setOpenNim((current) => (current === student.nim ? null : student.nim))}
                />
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </section>
  )
}

function StudentRows({
  student,
  view,
  selected,
  open,
  onSelect,
  onToggle,
}: {
  student: ClassStudent
  view: View
  selected: boolean
  open: boolean
  onSelect: (nim: string) => void
  onToggle: () => void
}) {
  const order = classDashboard.students.findIndex((row) => row.nim === student.nim) + 1
  const gap = student.total_sheet1 - student.total_bentuk
  const low = student.components.filter((score) => score <= 25).length
  const colSpan = view === "semua" ? 6 : 7
  return (
    <>
      <TableRow className={selected ? "bg-muted/60" : undefined}>
        <TableCell className="font-mono tabular-nums">{order}</TableCell>
        <TableCell className="font-mono tabular-nums">{student.nim}</TableCell>
        <TableCell>
          <button
            type="button"
            className="text-left font-medium underline-offset-4 hover:underline"
            aria-expanded={open}
            onClick={() => {
              onSelect(student.nim)
              onToggle()
            }}
          >
            {student.name}
          </button>
        </TableCell>
        <TableCell>{student.letter}</TableCell>
        <TableCell className="text-right font-mono tabular-nums">
          {formatMetric(student.total_sheet1, 2)}
        </TableCell>
        <TableCell className="text-right font-mono tabular-nums">
          {formatMetric(student.total_bentuk, 2)}
        </TableCell>
        {view === "selisih" ? (
          <TableCell className="text-right">
            {Math.abs(gap) >= GAP ? (
              <Badge variant="destructive">{formatMetric(gap, 2)}</Badge>
            ) : (
              <span className="font-mono tabular-nums">{formatMetric(gap, 2)}</span>
            )}
          </TableCell>
        ) : null}
        {view === "outlier" ? (
          <TableCell className="text-right font-mono tabular-nums">{low}</TableCell>
        ) : null}
      </TableRow>
      {open ? (
        <TableRow>
          <TableCell colSpan={colSpan}>
            <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {classDashboard.components.map((column, index) => {
                const score = student.components[index]
                const lowScore = score <= 25
                return (
                  <li key={column.id} className="flex items-baseline justify-between gap-2 text-sm">
                    <span>
                      {column.label}
                      {lowScore ? <span className="text-destructive"> · rendah</span> : null}
                    </span>
                    <span className="font-mono tabular-nums">
                      {formatMetric(score, 0)}
                      <span className="text-muted-foreground"> / {formatMetric(column.class_mean)}</span>
                    </span>
                  </li>
                )
              })}
            </ul>
          </TableCell>
        </TableRow>
      ) : null}
    </>
  )
}
