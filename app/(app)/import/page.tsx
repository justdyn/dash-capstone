"use client"

import * as React from "react"

import { DeleteImportDialog } from "@/components/import/delete-import-dialog"
import { ImportFormDialog } from "@/components/import/import-form-dialog"
import { ImportsTable } from "@/components/import/imports-table"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { getToken, listImports } from "@/lib/api"
import type { ImportBatch, ImportResult } from "@/lib/types"

function formatPercent(value: number): string {
  return value.toLocaleString("id-ID", { maximumFractionDigits: 1 })
}

export default function ImportPage() {
  const [batches, setBatches] = React.useState<ImportBatch[]>([])
  const [loading, setLoading] = React.useState(true)
  const [listError, setListError] = React.useState<string | null>(null)
  const [formOpen, setFormOpen] = React.useState(false)
  const [editBatch, setEditBatch] = React.useState<ImportBatch | null>(null)
  const [formKey, setFormKey] = React.useState(0)
  const [focusId, setFocusId] = React.useState("import-create")
  const [deleteBatch, setDeleteBatch] = React.useState<ImportBatch | null>(null)
  const [lastResult, setLastResult] = React.useState<ImportResult | null>(null)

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

  async function onSaved(result: ImportResult) {
    setFormOpen(false)
    setLastResult(result)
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
      {lastResult?.students ? (
        <Alert>
          <AlertTitle>
            Impor {lastResult.course_code}
            {lastResult.class_section ? ` kelas ${lastResult.class_section}` : ""} berhasil
          </AlertTitle>
          <AlertDescription>
            <p>
              {lastResult.students.created} mahasiswa baru, {lastResult.students.updated} diperbarui,{" "}
              {lastResult.students.unchanged} tidak berubah.
            </p>
            {lastResult.students.angkatan_changed ? (
              <p>
                Angkatan {lastResult.students.angkatan_changed} mahasiswa diganti menjadi{" "}
                {lastResult.angkatan} sesuai isian form. Periksa bila kelas ini berisi beberapa
                angkatan.
              </p>
            ) : null}
          </AlertDescription>
        </Alert>
      ) : null}
      {lastResult && lastResult.unmapped_components.length ? (
        <Alert>
          <AlertTitle>
            {lastResult.unmapped_components.length} komponen (
            {formatPercent(100 - lastResult.mapped_weight_pct)}% bobot) belum terhubung ke
            sub-CPMK
          </AlertTitle>
          <AlertDescription>
            <p>
              Impor {lastResult.course_code} berhasil, tetapi capaian CPL mata kuliah ini belum
              lengkap. Hubungkan komponen berikut lewat data pemetaan prodi:
            </p>
            <ul className="ml-4 list-disc">
              {lastResult.unmapped_components.slice(0, 8).map((item) => (
                <li key={item.simkur_code}>
                  {item.label?.split("\n").filter(Boolean).pop() || item.simkur_code} (ID{" "}
                  {item.simkur_code}, bobot {formatPercent(item.weight)})
                </li>
              ))}
            </ul>
            {lastResult.unmapped_components.length > 8 ? (
              <p>…dan {lastResult.unmapped_components.length - 8} lainnya.</p>
            ) : null}
          </AlertDescription>
        </Alert>
      ) : null}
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
        onSaved={(result) => void onSaved(result)}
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
