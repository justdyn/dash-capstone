"use client"

import { useId, useState, type FormEvent } from "react"
import Link from "next/link"
import { followupStatus, type EvaluatedFollowup } from "@/components/followups/followup-options"
import { CreateFollowupButton, useFollowupActions, useFollowupList } from "@/components/followups/followup-sheet"
import { DashboardFilters } from "@/components/dashboard/dashboard-filters"
import { SectionCard } from "@/components/dashboard/section-card"
import { normalizeSearch, splitFilterValues } from "@/lib/filter-values"
import { matchesFollowupStatus } from "@/lib/dashboard-search"
import { StatusBadge } from "@/components/dashboard/StatusBadge"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty"
import { Field, FieldError, FieldLabel } from "@/components/ui/field"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Skeleton } from "@/components/ui/skeleton"
import { Textarea } from "@/components/ui/textarea"
import { useFilters } from "@/hooks/use-filters"
import { useSession } from "@/hooks/use-session"
import { apiSend } from "@/lib/api"
import { formatMetric, formatPercent } from "@/lib/dashboard-format"
import type { FiltersRead, Followup, FollowupEvaluation } from "@/lib/types"

export function impactText(evaluation: FollowupEvaluation | null | undefined): string {
  if (!evaluation) return "—"
  if (evaluation.before && evaluation.after && evaluation.delta_pp != null) {
    const delta = evaluation.delta_pp
    return `Dampak tindak lanjut: ${formatPercent(evaluation.before.pct_capai)} → ${formatPercent(evaluation.after.pct_capai)} (${delta > 0 ? "+" : ""}${formatMetric(delta)} poin)`
  }
  if (!evaluation.after) return "Belum ada data semester target"
  if (!evaluation.before) return "Belum ada data semester awal"
  return "Data terlalu sedikit"
}

function FollowupRow({ item, href, onDismiss }: { item: EvaluatedFollowup; href?: string; onDismiss?: () => void }) {
  const { user } = useSession()
  const { openEditor, saved } = useFollowupActions()
  const [note, setNote] = useState(item.catatan_peningkatan ?? "")
  const [error, setError] = useState("")
  const [open, setOpen] = useState(false)
  const [pending, setPending] = useState(false)
  const [optimistic, setOptimistic] = useState(false)
  const id = useId()
  const side = (value: FollowupEvaluation["before"]) =>
    value ? formatPercent(value.pct_capai) + " · n=" + value.n : "—"

  async function complete(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending) return
    if (!note.trim()) {
      setError("Tulis hasil perbaikan sebelum menandai selesai.")
      return
    }
    setError("")
    setPending(true)
    setOptimistic(true)
    try {
      const updated = await apiSend<Followup>("PATCH", `/api/v1/followups/${item.id}`, { status: "SELESAI", catatan_peningkatan: note.trim() })
      setOpen(false)
      saved(updated)
    } catch (cause) {
      setOptimistic(false)
      setError(cause instanceof Error ? cause.message : "Perubahan belum disimpan. Coba lagi.")
    } finally {
      setPending(false)
    }
  }

  return (
    <li id={`tindak-lanjut-${item.id}`} className="flex min-w-0 scroll-mt-20 flex-col gap-3 py-4 first:pt-0">
      {onDismiss && <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs text-muted-foreground">Tindak lanjut tersimpan di luar filter aktif.</span>
        <Button type="button" variant="ghost" size="sm" onClick={onDismiss}>Sembunyikan</Button>
      </div>}
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-medium wrap-break-word">{item.tindakan}</p>
          <p className="text-sm text-muted-foreground">
            {href ? <Link className="underline underline-offset-4" href={href} scroll={false}>{item.cpl_code}</Link> : item.cpl_code}
            {" · "}{item.course_code} · PIC {item.pic}
          </p>
        </div>
        <StatusBadge status={optimistic ? "SELESAI" : followupStatus(item)} />
      </div>
      <dl className="flex flex-wrap gap-x-6 gap-y-2 text-xs">
        <div><dt className="text-muted-foreground">Evaluasi</dt><dd>{item.semester} · {side(item.evaluation?.before ?? null)}</dd></div>
        <div><dt className="text-muted-foreground">Target</dt><dd>{item.semester_target} · {side(item.evaluation?.after ?? null)}</dd></div>
        <div><dt className="text-muted-foreground">Dampak</dt><dd>{impactText(item.evaluation)}</dd></div>
      </dl>
      {(optimistic ? note : item.catatan_peningkatan) && <p className="text-sm wrap-break-word">{optimistic ? note : item.catatan_peningkatan}</p>}
      {user?.role === "admin" && (
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="outline" onClick={(event) => openEditor({ source: item, edit: true }, event.currentTarget)}>Ubah</Button>
          <Button size="sm" variant="outline" onClick={(event) => openEditor({ source: item }, event.currentTarget)}>Duplikat</Button>
          {item.status === "OPEN" && (
            <Popover open={open} onOpenChange={setOpen}>
              <PopoverTrigger asChild><Button size="sm" variant="outline">Tandai selesai</Button></PopoverTrigger>
              <PopoverContent align="start" className="w-72 max-w-[calc(100vw-2rem)]">
                <form className="flex flex-col gap-2" onSubmit={complete}>
                  <p className="text-xs text-muted-foreground">{impactText(item.evaluation)}</p>
                  <Field>
                    <FieldLabel htmlFor={id}>Catatan peningkatan</FieldLabel>
                    <Textarea id={id} value={note} onChange={(event) => setNote(event.target.value)} aria-invalid={Boolean(error)} aria-describedby={error ? id + "-error" : undefined} />
                    {error && <FieldError id={id + "-error"}>{error}</FieldError>}
                  </Field>
                  <Button type="submit" size="sm" disabled={pending}>{pending ? "Menyimpan…" : "Simpan status selesai"}</Button>
                </form>
              </PopoverContent>
            </Popover>
          )}
        </div>
      )}
    </li>
  )
}

export function FollowupPanel({ course, cpl, openOnly, dashboard }: {
  course?: string
  cpl?: string
  openOnly?: boolean
  dashboard?: { catalog: FiltersRead | null; detailHref: (item: Followup) => string }
}) {
  const { params } = useFilters()
  const { revealed, dismissRevealed } = useFollowupActions()
  const query = new URLSearchParams({ include_evaluation: "true" })
  const values = dashboard ? {
    course: params.get("t_course"), cpl: params.get("t_cpl"),
    target: params.get("t_target"), q: normalizeSearch(params.get("t_q") ?? ""),
  } : { course, cpl, status: openOnly ? "OPEN" : "" }
  for (const [key, value] of Object.entries(values)) if (value) query.set(key, value)
  const list = useFollowupList<EvaluatedFollowup[]>(`/api/v1/followups?${query}`)
  const statuses = dashboard ? splitFilterValues(params.get("t_status")) : []
  const rows = (list.data ?? []).filter((item) => matchesFollowupStatus(item, statuses))
  const shown = dashboard && revealed && !rows.some((item) => item.id === revealed.id) ? revealed : null
  const filtered = statuses.length > 0 || Object.values(values).some(Boolean)

  const content = list.error ? (
    <Alert variant="destructive">
      <AlertTitle>Gagal memuat tindak lanjut</AlertTitle>
      <AlertDescription><Button type="button" variant="outline" size="sm" onClick={list.retry}>Coba lagi</Button></AlertDescription>
    </Alert>
  ) : list.loading ? <Skeleton className="h-24 motion-reduce:animate-none" /> : rows.length || shown ? (
    <ul className="divide-y divide-border">
      {shown && <FollowupRow key={shown.id} item={shown} href={dashboard?.detailHref(shown)} onDismiss={dismissRevealed} />}
      {rows.map((item) => <FollowupRow key={item.id} item={item} href={dashboard?.detailHref(item)} />)}
    </ul>
  ) : dashboard && filtered ? null : (
    <Empty>
      <EmptyHeader>
        <EmptyTitle>Belum ada tindak lanjut</EmptyTitle>
        <EmptyDescription>{filtered ? "Sesuaikan filter untuk melihat tindak lanjut lainnya." : "Catat tindakan perbaikan setelah evaluasi CPL."}</EmptyDescription>
      </EmptyHeader>
      <EmptyContent><CreateFollowupButton cpl={cpl || values.cpl || undefined} course={course || values.course || undefined} label="Buat tindak lanjut pertama" primary /></EmptyContent>
    </Empty>
  )

  if (!dashboard) return content
  return (
    <div className="flex flex-col gap-4">
      <DashboardFilters tab="tindak-lanjut" catalog={dashboard.catalog} pending={list.loading}
        resultCount={list.data ? { shown: rows.length, total: Object.values(values).some(Boolean) ? undefined : list.data.length, noun: "tindak lanjut" } : undefined} />
      <p className="text-xs text-muted-foreground">
        Bukti LED C.2 butir 2.4.B (tindak lanjut) dan 2.5.B (peningkatan).
        Dampak = % capaian semester tindak lanjut dibuat → % di semester target, per mata kuliah.
      </p>
      <SectionCard title="Daftar tindak lanjut" action={<CreateFollowupButton cpl={values.cpl ?? undefined} course={values.course ?? undefined} />}>
        {content}
      </SectionCard>
    </div>
  )
}
