"use client"

import * as React from "react"

import { ChevronDown, ListFilter, Plus } from "lucide-react"

import { DataTable } from "@/components/data-table/data-table"
import { importColumns } from "@/components/import/imports-columns"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import { filterImportBatches, importStatusBadge } from "@/lib/import-status"
import type { ImportBatch } from "@/lib/types"

const INITIAL_SORTING = [{ id: "created_at", desc: true }]

export function ImportsTable({
  batches,
  loading,
  onCreate,
  onEdit,
  onDelete,
}: {
  batches: ImportBatch[]
  loading: boolean
  onCreate: () => void
  onEdit: (batch: ImportBatch) => void
  onDelete: (batch: ImportBatch) => void
}) {
  const [query, setQuery] = React.useState("")
  const [status, setStatus] = React.useState("all")
  const columns = React.useMemo(() => importColumns(onEdit, onDelete), [onEdit, onDelete])
  const filtered = filterImportBatches(batches, query, status)
  const statuses = [...new Set(batches.map((batch) => batch.status))]
  const emptyLabel = batches.length ? "Tidak ada yang cocok." : "Belum ada impor."

  return (
    <DataTable
      data={filtered}
      columns={columns}
      getRowId={(row) => row.id}
      loading={loading}
      emptyLabel={emptyLabel}
      initialSorting={INITIAL_SORTING}
      rowsPerPageId="import-rows-per-page"
      toolbar={({ setPageIndex }) => (
        <>
          <Input
            aria-label="Cari riwayat impor"
            placeholder="Cari…"
            className="sm:w-64"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value)
              setPageIndex(0)
            }}
          />
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="sm">
                <ListFilter data-icon="inline-start" />
                Status
                <ChevronDown data-icon="inline-end" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-40">
              <DropdownMenuRadioGroup
                value={status}
                onValueChange={(value) => {
                  setStatus(value)
                  setPageIndex(0)
                }}
              >
                <DropdownMenuRadioItem value="all">Semua status</DropdownMenuRadioItem>
                {statuses.map((option) => (
                  <DropdownMenuRadioItem key={option} value={option}>
                    {importStatusBadge(option).label}
                  </DropdownMenuRadioItem>
                ))}
              </DropdownMenuRadioGroup>
            </DropdownMenuContent>
          </DropdownMenu>
          <Button id="import-create" onClick={onCreate}>
            <Plus data-icon="inline-start" />
            Impor
          </Button>
        </>
      )}
    />
  )
}
