"use client"

import { createContext, useContext, useRef, useState, type ReactNode } from "react"
import { Settings2 } from "lucide-react"

import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { Skeleton } from "@/components/ui/skeleton"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Textarea } from "@/components/ui/textarea"
import { useApi } from "@/hooks/use-api"
import { useSession } from "@/hooks/use-session"
import { apiSend } from "@/lib/api"
import type { CplMapResp, ThresholdRow } from "@/lib/types"

type OfficialSettings = {
  openThreshold: (trigger: HTMLElement) => void
  thresholdRevision: number
  refreshOfficialData: () => void
}

const OfficialSettingsContext = createContext<OfficialSettings>({
  openThreshold: () => {},
  thresholdRevision: 0,
  refreshOfficialData: () => {},
})

export function useOfficialSettings() {
  return useContext(OfficialSettingsContext)
}

export function ThresholdSettings({ children }: { children: ReactNode }) {
  const { user } = useSession()
  const [open, setOpen] = useState(false)
  const [thresholdRevision, setRevision] = useState(0)
  const lastTrigger = useRef<HTMLElement>(null)
  const isAdmin = user?.role === "admin"
  const refreshOfficialData = () => setRevision((current) => current + 1)

  return (
    <OfficialSettingsContext.Provider value={{
      thresholdRevision,
      refreshOfficialData,
      openThreshold: (trigger) => {
        if (!isAdmin) return
        lastTrigger.current = trigger
        setOpen(true)
      },
    }}>
      {children}
      {isAdmin && (
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetContent
            className="w-full max-w-full overflow-y-auto overscroll-contain motion-reduce:animate-none sm:max-w-lg"
            showCloseButton={false}
            onCloseAutoFocus={(event) => {
              const trigger = lastTrigger.current
              if (!trigger?.isConnected) return
              event.preventDefault()
              requestAnimationFrame(() => trigger.focus())
            }}
          >
            <SheetHeader>
              <SheetTitle>Atur ambang</SheetTitle>
              <SheetDescription>Tetapkan skor minimum dan proporsi ketercapaian sesuai ketentuan prodi.</SheetDescription>
            </SheetHeader>
            {open && <ThresholdEditor onSaved={refreshOfficialData} />}
          </SheetContent>
        </Sheet>
      )}
    </OfficialSettingsContext.Provider>
  )
}

export function ThresholdSettingsButton({ resolution = false }: { resolution?: boolean }) {
  const { user } = useSession()
  const { openThreshold } = useOfficialSettings()
  if (user?.role !== "admin") return null
  return (
    <Button
      type="button"
      variant={resolution ? "link" : "outline"}
      size="sm"
      className={resolution ? "h-auto px-0" : undefined}
      onClick={(event) => openThreshold(event.currentTarget)}
    >
      {!resolution && <Settings2 data-icon="inline-start" />}
      {resolution ? "Atur ambang resmi" : "Atur ambang"}
    </Button>
  )
}

const datetime = new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short" })
const number = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 2 })
const GLOBAL = "global"

function ThresholdEditor({ onSaved }: { onSaved: () => void }) {
  const thresholds = useApi<ThresholdRow[]>("/api/v1/thresholds")
  const mapping = useApi<CplMapResp>("/api/v1/curriculum/cpl-map")
  const [scope, setScope] = useState(GLOBAL)
  const [saved, setSaved] = useState<Record<string, ThresholdRow>>({})
  const rows = new Map(thresholds.data?.map((row) => [row.cpl_code ?? GLOBAL, row]))
  for (const [key, row] of Object.entries(saved)) rows.set(key, row)
  const cpls = new Map(mapping.data?.rows.map((row) => [row.cpl_code, row.cpl_title]))
  for (const key of rows.keys()) {
    if (key !== GLOBAL && !cpls.has(key)) cpls.set(key, null)
  }
  const overrides = Array.from(rows.values()).filter((row) => row.scope === "cpl")
  const active = rows.get(scope)
  const global = rows.get(GLOBAL)

  return (
    <div className="flex flex-col gap-4 px-6 pb-6">
      {thresholds.error && (
        <Alert variant="destructive">
          <AlertDescription>
            Data ambang belum dapat dimuat.
            <Button variant="link" onClick={thresholds.retry}>Coba lagi</Button>
          </AlertDescription>
        </Alert>
      )}
      {thresholds.loading && <Skeleton className="h-44 motion-reduce:animate-none" />}
      {global && <>
        <Field>
          <FieldLabel htmlFor="threshold-scope">Cakupan ambang</FieldLabel>
          <Select value={scope} onValueChange={setScope}>
            <SelectTrigger id="threshold-scope"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectGroup>
                <SelectItem value={GLOBAL}>Global</SelectItem>
                {Array.from(cpls).map(([code, title]) => (
                  <SelectItem value={code} key={code}>{code}{title ? ` · ${title}` : ""}</SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        </Field>
        <ThresholdForm key={scope} scope={scope} active={active} defaults={global}
          onSaved={(row) => {
            setSaved((prev) => ({ ...prev, [scope]: row }))
            onSaved()
          }} />
        {mapping.error && <p role="status" className="text-muted-foreground">Daftar CPL belum dapat dimuat. <Button variant="link" onClick={mapping.retry}>Coba lagi</Button></p>}
        {(cpls.size > 0 || overrides.length > 0) && (
          <section className="flex flex-col gap-2">
            <h3 className="font-medium">Ambang khusus per CPL</h3>
            <p className="text-muted-foreground">Dasbor menghitung ketercapaian dengan ambang global. Ambang khusus disimpan sebagai pengaturan per CPL.</p>
            {overrides.length > 0 && <Table>
              <TableHeader><TableRow><TableHead>CPL</TableHead><TableHead>Skor</TableHead><TableHead>Proporsi</TableHead><TableHead>Status</TableHead></TableRow></TableHeader>
              <TableBody>{overrides.map((row) => (
                <TableRow key={row.id}>
                  <TableCell>{row.cpl_code}</TableCell>
                  <TableCell>{number.format(row.skor_min)}</TableCell>
                  <TableCell>{number.format(row.proporsi_min * 100)}%</TableCell>
                  <TableCell>{row.is_official ? "Resmi" : "Estimasi"}</TableCell>
                </TableRow>
              ))}</TableBody>
            </Table>}
          </section>
        )}
      </>}
      <SheetClose asChild><Button type="button" variant="outline" className="self-end">Tutup</Button></SheetClose>
    </div>
  )
}

function ThresholdForm({
  scope, active, defaults, onSaved,
}: {
  scope: string
  active?: ThresholdRow
  defaults: ThresholdRow
  onSaved: (row: ThresholdRow) => void
}) {
  const [score, setScore] = useState(String((active ?? defaults).skor_min))
  const [proportion, setProportion] = useState(String(Number(((active ?? defaults).proporsi_min * 100).toFixed(1))))
  const [note, setNote] = useState(active?.note ?? "")
  const [official, setOfficial] = useState(active?.is_official ?? false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")
  const [message, setMessage] = useState("")

  async function save() {
    setError("")
    setMessage("")
    setSaving(true)
    try {
      const row = await apiSend<ThresholdRow>("PUT", "/api/v1/thresholds", {
        scope: scope === GLOBAL ? GLOBAL : "cpl",
        cpl_code: scope === GLOBAL ? null : scope,
        skor_min: Number(score),
        proporsi_min: Number((Number(proportion) / 100).toFixed(3)),
        note: note.trim() || null,
        is_official: official,
      })
      onSaved(row)
      setMessage("Ambang tersimpan.")
    } catch {
      setError("Ambang belum tersimpan. Periksa nilai dan koneksi, lalu coba lagi.")
    } finally {
      setSaving(false)
    }
  }

  return (
    <form className="flex flex-col gap-3" onSubmit={(event) => {
      event.preventDefault()
      void save()
    }}>
      <FieldGroup className="gap-3">
        <Field><FieldLabel htmlFor="threshold-score">Skor minimum (0–100)</FieldLabel>
          <Input id="threshold-score" type="number" min={0} max={100} step={0.01} required value={score} onChange={(event) => setScore(event.target.value)} />
        </Field>
        <Field><FieldLabel htmlFor="threshold-share">Proporsi minimum (0–100%)</FieldLabel>
          <Input id="threshold-share" type="number" min={0} max={100} step={0.1} required value={proportion} onChange={(event) => setProportion(event.target.value)} />
        </Field>
        <Field><FieldLabel htmlFor="threshold-note">Catatan (opsional)</FieldLabel>
          <Textarea id="threshold-note" value={note} onChange={(event) => setNote(event.target.value)} />
        </Field>
        <Field orientation="horizontal">
          <Checkbox id="threshold-official" checked={official} onCheckedChange={(checked) => setOfficial(checked === true)} />
          <FieldLabel htmlFor="threshold-official">Tetapkan sebagai ambang resmi prodi</FieldLabel>
        </Field>
      </FieldGroup>
      {active && <p className="text-xs text-muted-foreground">
        Diperbarui oleh {active.updated_by_name ?? active.updated_by ?? "Sistem"} · {datetime.format(new Date(active.updated_at))}
      </p>}
      {error && <p role="alert" className="text-destructive">{error}</p>}
      <p role="status">{message}</p>
      <Button type="submit" className="self-start" disabled={saving}>{saving ? "Menyimpan…" : "Simpan ambang"}</Button>
    </form>
  )
}
