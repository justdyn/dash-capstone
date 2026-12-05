"use client"

import Link from "next/link"
import { Plus } from "lucide-react"
import { createContext, useContext, useRef, useState, type ReactNode } from "react"
import { FollowupEditor, type FollowupDraft, type FollowupPrefill } from "@/components/followups/followup-editor"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { useApi } from "@/hooks/use-api"
import { useFilters } from "@/hooks/use-filters"
import { useSession } from "@/hooks/use-session"
import { apiSend } from "@/lib/api"
import { updateDashboardParams } from "@/lib/dashboard-format"
import type { Followup } from "@/lib/types"

const FollowupContext = createContext<{
  openEditor: (prefill: FollowupPrefill, trigger: HTMLElement | null) => void
  revision: number
  saved: (item: Followup) => void
  revealed: Followup | null
  dismissRevealed: () => void
}>({
  openEditor: () => {},
  revision: 0,
  saved: () => {},
  revealed: null,
  dismissRevealed: () => {},
})

export function useFollowupActions() {
  return useContext(FollowupContext)
}

export function useFollowupList<T>(path: string | null) {
  return useApi<T>(path, useFollowupActions().revision)
}

export function FollowupProvider({ children }: { children: ReactNode }) {
  const { user } = useSession()
  const { params } = useFilters()
  const [editor, setEditor] = useState<FollowupPrefill | null>(null)
  const [revision, setRevision] = useState(0)
  const [notice, setNotice] = useState<Followup | null>(null)
  const [revealed, setRevealed] = useState<Followup | null>(null)
  const trigger = useRef<HTMLElement | null>(null)
  const admin = user?.role === "admin"
  function saved(item: Followup) {
    setRevision((value) => value + 1)
    setNotice(item)
    setRevealed((current) => current?.id === item.id ? item : current)
  }
  async function save(draft: FollowupDraft, again: boolean) {
    if (!editor || !admin) return
    const edited = editor.edit && editor.source
    const item = edited
      ? await apiSend<Followup>("PATCH", `/api/v1/followups/${edited.id}`, {
          sub_cpmk_code: draft.sub_cpmk_code, semester_target: draft.semester_target, tindakan: draft.tindakan, pic: draft.pic,
        })
      : await apiSend<Followup>("POST", "/api/v1/followups", draft)
    saved(item)
    if (!again) setEditor(null)
  }

  const result = notice ? updateDashboardParams(params, { tab: "tindak-lanjut", cpl: "", cpl_course: "" }) : null
  return (
    <FollowupContext.Provider value={{
      revision, saved, revealed, dismissRevealed: () => setRevealed(null),
      openEditor: (prefill, element) => {
        if (!admin) return
        trigger.current = element
        setEditor(prefill)
      },
    }}>
      {children}
      <div role="status" className="fixed end-4 bottom-4 z-40 w-[min(24rem,calc(100%-2rem))]">
        {notice && result && !editor && (
          <Alert className="bg-background shadow-md">
            <AlertTitle>Tindak lanjut tersimpan</AlertTitle>
            <AlertDescription className="flex flex-wrap items-center gap-2">
              <Button asChild variant="outline" size="sm"><Link href={`/?${result}#tindak-lanjut-${notice.id}`} onClick={() => {
                setRevealed(notice)
                setNotice(null)
              }}>Lihat</Link></Button>
              <Button type="button" variant="ghost" size="sm" onClick={() => setNotice(null)}>Tutup</Button>
            </AlertDescription>
          </Alert>
        )}
      </div>
      {admin && (
        <Sheet open={Boolean(editor)} onOpenChange={(open) => { if (!open) setEditor(null) }}>
          <SheetContent showCloseButton={false} className="data-[side=right]:w-full data-[side=right]:sm:max-w-xl motion-reduce:animate-none"
            onCloseAutoFocus={(event) => {
              if (!trigger.current?.isConnected) return
              event.preventDefault()
              trigger.current.focus({ preventScroll: true })
            }}>
            <SheetHeader className="pe-28">
              <SheetTitle>{editor?.edit ? "Ubah tindak lanjut" : "Buat tindak lanjut"}</SheetTitle>
              <SheetDescription>Catat tindakan perbaikan, PIC, dan semester target.</SheetDescription>
            </SheetHeader>
            <SheetClose asChild><Button className="absolute end-4 top-4" variant="outline" size="sm">Tutup</Button></SheetClose>
            {editor && <FollowupEditor prefill={editor} onSave={save} />}
          </SheetContent>
        </Sheet>
      )}
    </FollowupContext.Provider>
  )
}

export function CreateFollowupButton({ cpl, course, semester, label = "Buat tindak lanjut", primary = false }: {
  cpl?: string
  course?: string
  semester?: string
  label?: string
  primary?: boolean
}) {
  const { user } = useSession()
  const { openEditor } = useFollowupActions()
  if (user?.role !== "admin") return null
  return (
    <Button type="button" size="sm" variant={primary ? "default" : "outline"}
      onClick={(event) => openEditor({ cpl, course, semester }, event.currentTarget)}>
      <Plus data-icon="inline-start" />{label}
    </Button>
  )
}
