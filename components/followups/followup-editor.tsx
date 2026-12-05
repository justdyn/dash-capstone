"use client"

import { useEffect, useId, useRef, useState, type FormEvent } from "react"
import { useApi } from "@/hooks/use-api"

import { FollowupCombobox } from "@/components/followups/followup-combobox"
import { semesterKey, type FollowupFormOptions } from "@/components/followups/followup-options"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import { SheetFooter } from "@/components/ui/sheet"
import { Textarea } from "@/components/ui/textarea"
import { ApiError } from "@/lib/api"
import { formatPercent } from "@/lib/dashboard-format"
import type { Followup } from "@/lib/types"

const TEMPLATES = [
  "Tambah sesi praktikum/latihan",
  "Revisi rubrik/instrumen asesmen",
  "Remedial & pengayaan",
  "Revisi materi/RPS",
  "Pendampingan mahasiswa berisiko",
  "Selaraskan bobot komponen",
]
const NO_SUB_CPMK = "__none"

export type FollowupPrefill = {
  cpl?: string
  course?: string
  semester?: string
  source?: Followup
  edit?: boolean
}
export type FollowupDraft = Pick<Followup, "cpl_code" | "course_code" | "sub_cpmk_code" | "semester" | "semester_target" | "pic" | "tindakan">

function optionsPath(cpl: string, course: string, semester: string) {
  const query = new URLSearchParams()
  if (cpl) query.set("cpl_code", cpl)
  if (course) query.set("course_code", course)
  if (semester) query.set("semester", semester)
  return "/api/v1/followups/form-options?" + query
}

export function FollowupEditor({
  prefill, onSave,
}: {
  prefill: FollowupPrefill
  onSave: (draft: FollowupDraft, again: boolean) => Promise<void>
}) {
  const cpl = prefill.cpl ?? prefill.source?.cpl_code ?? ""
  const course = prefill.course ?? prefill.source?.course_code ?? ""
  const semester = prefill.semester ?? prefill.source?.semester ?? ""
  const initial = useApi<FollowupFormOptions>(optionsPath(cpl, course, semester))

  if (initial.error) {
    return (
      <div role="alert" className="flex flex-col items-start gap-3 px-6">
        <p className="text-destructive">Pilihan tindak lanjut gagal dimuat. Periksa koneksi lalu coba lagi.</p>
        <Button type="button" variant="outline" onClick={initial.retry}>Coba lagi</Button>
      </div>
    )
  }
  if (!initial.data) return <Skeleton className="mx-6 h-48 motion-reduce:animate-none" aria-label="Memuat pilihan tindak lanjut" />
  return <FollowupForm prefill={prefill} initial={initial.data} initialPath={optionsPath(cpl, course, semester)} onSave={onSave} />
}

function FollowupForm({
  prefill, initial, initialPath, onSave,
}: {
  prefill: FollowupPrefill
  initial: FollowupFormOptions
  initialPath: string
  onSave: (draft: FollowupDraft, again: boolean) => Promise<void>
}) {
  const id = useId()
  const form = useRef<HTMLFormElement>(null)
  const focusAfterSave = useRef(false)
  const savedValues = prefill.source
  const [cpl, setCpl] = useState(prefill.cpl ?? savedValues?.cpl_code ?? "")
  const [courseChoice, setCourseChoice] = useState<string | null>(prefill.course ?? savedValues?.course_code ?? null)
  const [semesterChoice, setSemester] = useState(prefill.semester ?? savedValues?.semester ?? "")
  const [targetChoice, setTarget] = useState(savedValues?.semester_target ?? "")
  const [sub, setSub] = useState(savedValues?.sub_cpmk_code ?? "")
  const [pic, setPic] = useState(savedValues?.pic ?? "")
  const [action, setAction] = useState(savedValues?.tindakan ?? "")
  const [saving, setSaving] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [message, setMessage] = useState("")
  const [savedAgain, setSavedAgain] = useState(false)
  const path = optionsPath(cpl, courseChoice ?? "", semesterChoice)
  const query = useApi<FollowupFormOptions>(path === initialPath ? null : path)
  const options = query.data ?? initial
  const courses = options.courses.filter((option) => !cpl || option.cpl_codes.includes(cpl))
  const course = courseChoice ?? (cpl && courses.length === 1 ? courses[0].code : "")
  const courseInfo = courses.find((option) => option.code === course)
  const cplInfo = options.cpls.find((option) => option.code === cpl)
  const semesters = courseInfo?.semesters ?? options.semesters
  // Existing legacy rows remain editable even if the old semester vanished from a fresh import.
  const semester = semesters.some(({ value }) => value === semesterChoice) || prefill.edit
    ? semesterChoice
    : semesters[0]?.value ?? ""
  const targetOptions = [...new Set([...semesters.map(({ value }) => value), ...options.target_semesters, ...(savedValues ? [savedValues.semester_target] : [])])]
    .filter((value) => semesterKey(value) > semesterKey(semester) || (prefill.edit && value === savedValues?.semester_target))
    .sort((a, b) => semesterKey(a) - semesterKey(b))
  const defaultTarget = options.defaults.semester_target ?? ""
  const target = targetOptions.includes(targetChoice) ? targetChoice
    : targetOptions.includes(defaultTarget) ? defaultTarget : targetOptions[0] ?? ""
  const fieldId = (key: string) => id + "-" + key
  const draft = { cpl_code: cpl, course_code: course, sub_cpmk_code: sub || null, semester, semester_target: target, pic: pic.trim(), tindakan: action.trim() }

  // The first available form paint happens after the options request.
  const firstEmpty = useRef(!cpl ? "cpl_code" : !course ? "course_code" : !semester ? "semester" : !target ? "semester_target" : !pic ? "pic" : "tindakan")
  useEffect(() => {
    document.getElementById(id + "-" + firstEmpty.current)?.focus()
  }, [id])
  useEffect(() => {
    if (!saving && focusAfterSave.current) {
      focusAfterSave.current = false
      document.getElementById(id + "-course_code")?.focus()
    }
  }, [id, saving])

  function focusError(fields: Record<string, string>) {
    const first = Object.keys(draft).find((key) => fields[key])
    if (first) requestAnimationFrame(() => document.getElementById(fieldId(first))?.focus())
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (saving) return
    const again = (event.nativeEvent as SubmitEvent).submitter?.id === fieldId("again")
    setMessage("")
    setSavedAgain(false)
    const next: Record<string, string> = {}
    if (!draft.cpl_code) next.cpl_code = "Pilih CPL."
    if (!draft.course_code) next.course_code = "Pilih mata kuliah."
    if (!draft.semester) next.semester = "Pilih semester evaluasi."
    if (!draft.semester_target || semesterKey(draft.semester_target) <= semesterKey(draft.semester)) next.semester_target = "Pilih semester target setelah semester evaluasi."
    if (!draft.pic) next.pic = "Pilih atau ketik nama PIC."
    if (!draft.tindakan) next.tindakan = "Tulis tindakan atau gunakan templat."
    setErrors(next)
    if (Object.keys(next).length) {
      focusError(next)
      return
    }
    setSaving(true)
    try {
      await onSave(draft, again)
      if (again) {
        setCourseChoice("")
        setSemester(draft.semester)
        setTarget(draft.semester_target)
        setSub("")
        setAction("")
        setSavedAgain(true)
        focusAfterSave.current = true
      }
    } catch (error) {
      if (error instanceof ApiError && Object.keys(error.fields).length) {
        setErrors(error.fields)
        focusError(error.fields)
      } else {
        setMessage(error instanceof ApiError ? error.message : "Tindak lanjut gagal disimpan. Periksa koneksi lalu coba lagi.")
      }
    } finally {
      setSaving(false)
    }
  }

  function comboLabel(key: string, label: string) {
    return <FieldLabel id={fieldId(key) + "-label"} htmlFor={fieldId(key)}>{label}</FieldLabel>
  }

  function errorFor(key: string) {
    return errors[key] ? <FieldError id={fieldId(key) + "-error"}>{errors[key]}</FieldError> : null
  }

  function select(key: string, label: string, value: string, values: { value: string; label: string }[], change: (v: string) => void, disabled = false) {
    return (
      <Field data-invalid={Boolean(errors[key])}>
        <FieldLabel htmlFor={fieldId(key)}>{label}</FieldLabel>
        <Select value={value} onValueChange={change} disabled={disabled}>
          <SelectTrigger id={fieldId(key)} aria-invalid={Boolean(errors[key])} aria-describedby={errors[key] ? fieldId(key) + "-error" : undefined}>
            <SelectValue placeholder={"Pilih " + label.toLowerCase()} />
          </SelectTrigger>
          <SelectContent><SelectGroup>{values.map((item) => <SelectItem value={item.value} key={item.value}>{item.label}</SelectItem>)}</SelectGroup></SelectContent>
        </Select>
        {errorFor(key)}
      </Field>
    )
  }

  return (
    <form ref={form} className="flex min-h-0 flex-1 flex-col" onSubmit={submit} onKeyDown={(event) => {
      if ((event.ctrlKey || event.metaKey) && event.key === "Enter" && !event.nativeEvent.isComposing) {
        event.preventDefault()
        form.current?.requestSubmit()
      }
    }}>
      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto overscroll-contain px-6 pb-4">
        {cplInfo && (
          <Card size="sm" role="status">
            <CardContent className="flex flex-col gap-1">
              <span className="font-medium">{cplInfo.code}{courseInfo ? " · " + (courseInfo.name ?? courseInfo.code) : ""}</span>
              <span className="text-muted-foreground">
                {query.loading ? "Memuat capaian…" : <>Capaian {formatPercent(courseInfo ? courseInfo.percent : cplInfo.percent)} dengan ambang {formatPercent(options.threshold_percent)}{semester ? " pada " + semester : ""}.</>}
                {courseInfo?.mapping_status === "ESTIMASI" && " Pemetaan ESTIMASI."}
              </span>
            </CardContent>
          </Card>
        )}
        {query.error && <div role="alert" className="flex flex-wrap items-center gap-2 text-destructive">
          <span>Rincian terkini gagal dimuat.</span><Button type="button" variant="outline" size="sm" onClick={query.retry}>Coba lagi</Button>
        </div>}
        <FieldGroup className="gap-4">
          <Field data-invalid={Boolean(errors.cpl_code)}>
            {comboLabel("cpl_code", "CPL")}
            <FollowupCombobox id={fieldId("cpl_code")} label="CPL" value={cpl} disabled={prefill.edit}
              error={errors.cpl_code} choices={options.cpls.map((item) => ({
                value: item.code,
                label: item.code + " · " + item.title,
                detail: formatPercent(item.percent),
                priority: item.below_threshold,
                status: item.below_threshold ? "Di bawah ambang" : item.status.toUpperCase() === "TERCAPAI" ? "Tercapai" : "Data belum memadai",
              }))} onChange={(value) => {
                if (value === cpl) return
                setCpl(value)
                setCourseChoice(null)
                setSub("")
              }} />
            {errorFor("cpl_code")}
          </Field>
          <Field data-invalid={Boolean(errors.course_code)}>
            {comboLabel("course_code", "Mata kuliah")}
            <FollowupCombobox id={fieldId("course_code")} label="mata kuliah" value={course} disabled={prefill.edit || !cpl}
              error={errors.course_code} choices={courses.map((item) => ({
                value: item.code, label: item.code + (item.name ? " · " + item.name : ""),
                detail: formatPercent(item.percent), status: item.mapping_status,
              }))} onChange={(value) => {
                if (value === course) return
                setCourseChoice(value)
                setSub("")
              }} />
            {errorFor("course_code")}
          </Field>
          {select("sub_cpmk_code", "Sub-CPMK (opsional)", sub || NO_SUB_CPMK, [
            { value: NO_SUB_CPMK, label: "Tidak spesifik" },
            ...(!query.loading && !query.error && course && cpl ? options.sub_cpmks : []).map((item) => ({
              value: item.code, label: item.code + " · " + item.title + (item.percent == null ? "" : " (" + formatPercent(item.percent) + ")"),
            })),
          ], (value) => setSub(value === NO_SUB_CPMK ? "" : value), !course || query.loading)}
          {select("semester", "Semester evaluasi", semester, [...new Set([...(prefill.edit && semester ? [semester] : []), ...semesters.map(({ value }) => value)])].map((value) => ({ value, label: value })), setSemester, prefill.edit)}
          {select("semester_target", "Semester target", target, targetOptions.map((value) => ({ value, label: value })), setTarget)}
          <Field data-invalid={Boolean(errors.pic)}>
            {comboLabel("pic", "PIC")}
            <FollowupCombobox id={fieldId("pic")} label="PIC" value={pic} custom error={errors.pic}
              choices={options.pic_suggestions.map((value) => ({ value, label: value }))} onChange={setPic} />
            {errorFor("pic")}
          </Field>
          <Field data-invalid={Boolean(errors.tindakan)}>
            <FieldLabel htmlFor={fieldId("tindakan")}>Tindakan</FieldLabel>
            <Textarea
              id={fieldId("tindakan")}
              aria-invalid={Boolean(errors.tindakan)}
              aria-describedby={[fieldId("counter"), ...(errors.tindakan ? [fieldId("tindakan") + "-error"] : [])].join(" ")}
              value={action}
              maxLength={500}
              onChange={(event) => setAction(event.target.value)}
              placeholder="Misal: Tambah dua sesi latihan sebelum UTS"
            />
            <FieldDescription id={fieldId("counter")} className="text-end tabular-nums">{action.length}/500 karakter</FieldDescription>
            {errorFor("tindakan")}
            <div className="flex flex-wrap gap-2" role="group" aria-label="Templat tindakan">
              {TEMPLATES.map((value) => (
                <Button key={value} type="button" size="sm" variant="outline" className="h-auto min-h-8 whitespace-normal" onClick={() => {
                  setAction((current) => current ? (current.trimEnd() + "\n" + value).slice(0, 500) : value)
                  document.getElementById(fieldId("tindakan"))?.focus()
                }}>{value}</Button>
              ))}
            </div>
          </Field>
        </FieldGroup>
        <p role="alert" className="text-sm text-destructive">{message}</p>
        <div role="status" className="text-sm text-muted-foreground">{savedAgain && "Tindak lanjut tersimpan."}</div>
      </div>
      <SheetFooter className="flex-row flex-wrap justify-end border-t py-4">
        {!prefill.edit && <Button type="submit" variant="outline" id={fieldId("again")} disabled={saving}>Simpan &amp; buat lagi</Button>}
        <Button type="submit" disabled={saving}>{saving ? "Menyimpan…" : "Simpan"}</Button>
      </SheetFooter>
    </form>
  )
}
