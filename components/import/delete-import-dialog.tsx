"use client"

import * as React from "react"
import type { MouseEvent } from "react"

import { ConfirmDialog } from "@/components/confirm-dialog"
import { deleteImport, getToken } from "@/lib/api"
import type { ImportBatch } from "@/lib/types"

export function DeleteImportDialog({
  batch,
  returnFocusId,
  onOpenChange,
  onDeleted,
}: {
  batch: ImportBatch | null
  returnFocusId: string
  onOpenChange: (open: boolean) => void
  onDeleted: () => void
}) {
  const [requestId, setRequestId] = React.useState(batch?.id)
  const [pending, setPending] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const openIdRef = React.useRef(batch?.id)
  const activeId = batch?.id
  if (activeId !== requestId) {
    setRequestId(activeId)
    setPending(false)
    setError(null)
  }
  React.useEffect(() => {
    openIdRef.current = activeId
  }, [activeId])

  async function onConfirm(event: MouseEvent<HTMLButtonElement>) {
    event.preventDefault()
    if (!activeId) return
    const token = getToken()
    if (!token) {
      setError("Sesi berakhir. Masuk lagi.")
      return
    }
    setPending(true)
    setError(null)
    try {
      await deleteImport(token, activeId)
      if (openIdRef.current !== activeId) return
      onDeleted()
    } catch (err) {
      if (openIdRef.current !== activeId) return
      setError(err instanceof Error ? err.message : "Gagal hapus")
      setPending(false)
    }
  }

  return (
    <ConfirmDialog
      open={batch != null}
      title="Hapus impor?"
      description={
        batch ? `${batch.course_code} · ${batch.semester}. Skor pada batch ini ikut terhapus.` : null
      }
      confirmLabel="Hapus"
      pending={pending}
      error={error}
      returnFocusId={returnFocusId}
      onOpenChange={onOpenChange}
      onConfirm={(event) => void onConfirm(event)}
    />
  )
}
