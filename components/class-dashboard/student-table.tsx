"use client"

import { useState } from "react"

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
import { isLowClassScore } from "@/lib/dashboard-search"
import { formatMetric } from "@/lib/dashboard-format"
import type { ClassSheet } from "@/lib/types"

type Student = ClassSheet["students"][number]

export function StudentTable({
  sheet,
  rows,
  selectedNim,
  onSelect,
}: {
  sheet: ClassSheet
  rows: Student[]
  selectedNim: string | null
  onSelect: (nim: string) => void
}) {
  const [openNim, setOpenNim] = useState<string | null>(null)
  return (
    <section className="flex flex-col gap-3">
      {rows.length === 0 ? (
        <Empty className="border">
          <EmptyHeader>
            <EmptyTitle>Tidak ada mahasiswa</EmptyTitle>
            <EmptyDescription>
              Ubah pencarian atau filter.
            </EmptyDescription>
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
                <TableHead className="text-right">Total terbobot</TableHead>
                <TableHead className="text-right">Komponen ≤ 25</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((student) => (
                <StudentRows
                  key={student.nim}
                  sheet={sheet}
                  student={student}
                  selected={student.nim === selectedNim}
                  open={student.nim === openNim}
                  onSelect={onSelect}
                  onToggle={() =>
                    setOpenNim((current) =>
                      current === student.nim ? null : student.nim
                    )
                  }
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
  sheet,
  student,
  selected,
  open,
  onSelect,
  onToggle,
}: {
  sheet: ClassSheet
  student: Student
  selected: boolean
  open: boolean
  onSelect: (nim: string) => void
  onToggle: () => void
}) {
  const order = sheet.students.findIndex((row) => row.nim === student.nim) + 1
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
        <TableCell className="text-right font-mono tabular-nums">
          {formatMetric(student.total, 2)}
        </TableCell>
        <TableCell className="text-right font-mono tabular-nums">
          {student.components.filter(isLowClassScore).length}
        </TableCell>
      </TableRow>
      {open ? (
        <TableRow>
          <TableCell colSpan={5}>
            <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {sheet.components.map((column, index) => {
                const score = student.components[index]
                return (
                  <li
                    key={column.id}
                    className="flex items-baseline justify-between gap-2 text-sm"
                  >
                    <span>
                      {column.label}
                      {isLowClassScore(score) ? (
                        <span className="text-destructive"> · rendah</span>
                      ) : null}
                    </span>
                    <span className="font-mono tabular-nums">
                      {formatMetric(score, 0)}
                      <span className="text-muted-foreground">
                        {" "}
                        / {formatMetric(column.class_mean)}
                      </span>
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
