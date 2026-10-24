"use client"

import * as React from "react"

import { DeleteImportDialog } from "@/components/import/delete-import-dialog"
import { ImportFormDialog } from "@/components/import/import-form-dialog"
import { ImportsTable } from "@/components/import/imports-table"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { getToken, listImports } from "@/lib/api"
import type { ImportBatch } from "@/lib/types"

export default function ImportPage() {
  const [batches, setBatches] = React.useState<ImportBatch[]>([])
  const [loading, setLoading] = React.useState(true)
  const [listError, setListError] = React.useState<string | null>(null)
  const [formOpen, setFormOpen] = React.useState(false)
  const [editBatch, setEditBatch] = React.useState<ImportBatch | null>(null)
  const [formKey, setFormKey] = React.useState(0)
  const [focusId, setFocusId] = React.useState("import-create")
  const [deleteBatch, setDeleteBatch] = React.useState<ImportBatch | null>(null)

  const refreshHistory = React.useCallback(async () => {
    const token = getToken()
    if (!token) return
    setBatches(await listImports(token))
  }, [])

  React.useEffect(() => {
    let cancelled = false
    void (async () => {
      const token = getToken()
      if (!token) {
        if (!cancelled) setLoading(false)
        return
      }
      try {
        const data = await listImports(token)
        if (!cancelled) setBatches(data)
      } catch (err) {
        if (!cancelled) {
          setListError(err instanceof Error ? err.message : "Gagal memuat riwayat")
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [])

  function openCreate() {
    setEditBatch(null)
    setFocusId("import-create")
    setFormKey((key) => key + 1)
    setFormOpen(true)
  }

  const openEdit = React.useCallback((batch: ImportBatch) => {
    setEditBatch(batch)
    setFocusId(`import-action-${batch.id}`)
    setFormKey((key) => key + 1)
    setFormOpen(true)
  }, [])

  async function onSaved() {
    setFormOpen(false)
    setListError(null)
    try {
      await refreshHistory()
    } catch (err) {
      setListError(err instanceof Error ? err.message : "Gagal memuat riwayat")
    }
  }

  async function onDeleted() {
    setDeleteBatch(null)
    setListError(null)
    try {
      await refreshHistory()
    } catch (err) {
      setListError(err instanceof Error ? err.message : "Gagal memuat riwayat")
    }
  }

  return (
    <div className="@container/main flex flex-col gap-4 md:gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">Impor</h1>
        <p className="text-sm text-muted-foreground">
          Unggah lembar Nilai Mahasiswa untuk satu mata kuliah, satu semester, dan satu angkatan.
        </p>
      </div>
      {listError ? (
        <Alert variant="destructive">
          <AlertDescription>{listError}</AlertDescription>
        </Alert>
      ) : null}
      <ImportsTable
        batches={batches}
        loading={loading}
        onCreate={openCreate}
        onEdit={openEdit}
        onDelete={(batch) => {
          setFocusId(`import-action-${batch.id}`)
          setDeleteBatch(batch)
        }}
      />
      <ImportFormDialog
        open={formOpen}
        batch={editBatch}
        formKey={formKey}
        returnFocusId={focusId}
        onOpenChange={setFormOpen}
        onSaved={() => void onSaved()}
      />
      <DeleteImportDialog
        batch={deleteBatch}
        returnFocusId={focusId}
        onOpenChange={(open) => {
          if (!open) setDeleteBatch(null)
        }}
        onDeleted={() => void onDeleted()}
      />
    </div>
  )
}
