"use client"

import { useState } from "react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { useApi } from "@/hooks/use-api"
import { useSession } from "@/hooks/use-session"
import { apiSend } from "@/lib/api"
import { formatMetric } from "@/lib/dashboard-format"
import type { Followup, FollowupEvaluation } from "@/lib/types"

function FollowupRow({ item }: { item: Followup }) {
  const evaluation = useApi<FollowupEvaluation>(`/api/v1/followups/${item.id}/evaluation`)
  const side = (value: FollowupEvaluation["before"]) =>
    value ? `${value.semester} ${formatMetric(value.pct_capai)}% (n ${value.n})` : "—"
  return (
    <TableRow>
      <TableCell className="font-mono">{item.cpl_code}</TableCell>
      <TableCell>{item.semester}</TableCell>
      <TableCell>{item.tindakan}</TableCell>
      <TableCell>{item.pic}</TableCell>
      <TableCell>{item.semester_target}</TableCell>
      <TableCell>{item.status}</TableCell>
      <TableCell>{evaluation.data ? side(evaluation.data.before) : "—"}</TableCell>
      <TableCell>{evaluation.data ? side(evaluation.data.after) : "—"}</TableCell>
      <TableCell className="font-mono">
        {evaluation.data?.delta_pp == null ? "—" : formatMetric(evaluation.data.delta_pp)}
      </TableCell>
      <TableCell>{evaluation.data?.reason ?? "—"}</TableCell>
    </TableRow>
  )
}

export function FollowupTable({ rows }: { rows: Followup[] }) {
  if (rows.length === 0) {
    return <p className="text-sm text-muted-foreground">Belum ada tindak lanjut.</p>
  }
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>CPL</TableHead>
          <TableHead>Semester</TableHead>
          <TableHead>Tindakan</TableHead>
          <TableHead>PIC</TableHead>
          <TableHead>Target</TableHead>
          <TableHead>Status</TableHead>
          <TableHead>Sebelum</TableHead>
          <TableHead>Sesudah</TableHead>
          <TableHead>Delta pp</TableHead>
          <TableHead>Catatan</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((row) => (
          <FollowupRow key={row.id} item={row} />
        ))}
      </TableBody>
    </Table>
  )
}

export function FollowupForm({
  course,
  cpl,
  onSaved,
}: {
  course: string
  cpl?: string
  onSaved: () => void
}) {
  const [tindakan, setTindakan] = useState("")
  const [pic, setPic] = useState("")
  const [semester, setSemester] = useState("")
  const [target, setTarget] = useState("")
  const [cplCode, setCplCode] = useState(cpl ?? "")
  const [error, setError] = useState<string | null>(null)

  async function save() {
    setError(null)
    try {
      await apiSend("POST", "/api/v1/followups", {
        cpl_code: cpl ?? cplCode,
        course_code: course,
        semester,
        semester_target: target,
        tindakan,
        pic,
      })
      setTindakan("")
      onSaved()
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menyimpan")
    }
  }

  return (
    <form
      className="grid gap-2 sm:grid-cols-2"
      onSubmit={(event) => {
        event.preventDefault()
        void save()
      }}
    >
      {cpl ? null : (
        <div className="flex flex-col gap-1">
          <Label htmlFor="fu-cpl">CPL</Label>
          <Input id="fu-cpl" value={cplCode} onChange={(event) => setCplCode(event.target.value)} required />
        </div>
      )}
      <div className="flex flex-col gap-1">
        <Label htmlFor="fu-semester">Semester masalah</Label>
        <Input id="fu-semester" value={semester} onChange={(event) => setSemester(event.target.value)} required />
      </div>
      <div className="flex flex-col gap-1">
        <Label htmlFor="fu-target">Semester target</Label>
        <Input id="fu-target" value={target} onChange={(event) => setTarget(event.target.value)} required />
      </div>
      <div className="flex flex-col gap-1">
        <Label htmlFor="fu-pic">PIC</Label>
        <Input id="fu-pic" value={pic} onChange={(event) => setPic(event.target.value)} required />
      </div>
      <div className="flex flex-col gap-1 sm:col-span-2">
        <Label htmlFor="fu-tindakan">Tindakan</Label>
        <Input id="fu-tindakan" value={tindakan} onChange={(event) => setTindakan(event.target.value)} required />
      </div>
      {error ? <p className="text-sm text-destructive sm:col-span-2">{error}</p> : null}
      <Button type="submit" className="sm:col-span-2 w-fit">
        Simpan tindak lanjut
      </Button>
    </form>
  )
}

export function FollowupPanel({
  course,
  cpl,
  openOnly,
}: {
  course: string
  cpl?: string
  openOnly?: boolean
}) {
  const { user } = useSession()
  const params = new URLSearchParams()
  if (course) params.set("course", course)
  if (cpl) params.set("cpl", cpl)
  if (openOnly) params.set("status", "OPEN")
  const list = useApi<Followup[]>(course ? `/api/v1/followups?${params}` : null)
  return (
    <div className="flex flex-col gap-4">
      <FollowupTable rows={list.data ?? []} />
      {user?.role === "admin" && course ? (
        <FollowupForm course={course} cpl={cpl} onSaved={list.retry} />
      ) : null}
    </div>
  )
}
