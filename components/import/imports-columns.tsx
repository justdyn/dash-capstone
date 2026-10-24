"use client"

import type { ColumnDef } from "@tanstack/react-table"

import { RowActions, SortHeader, selectionColumn } from "@/components/data-table/data-table"
import { Badge } from "@/components/ui/badge"
import { DropdownMenuItem } from "@/components/ui/dropdown-menu"
import type { DataTableFeatures } from "@/lib/data-table-features"
import { importStatusBadge } from "@/lib/import-status"
import type { ImportBatch } from "@/lib/types"

export function importColumns(
  onEdit: (batch: ImportBatch) => void,
  onDelete: (batch: ImportBatch) => void
): ColumnDef<DataTableFeatures, ImportBatch>[] {
  return [
    selectionColumn<ImportBatch>({
      ariaLabelAll: "Pilih semua impor di halaman ini",
      ariaLabelRow: (row) => `Pilih ${row.course_code}`,
    }),
    {
      accessorKey: "course_code",
      header: ({ column }) => (
        <SortHeader label="Mata kuliah" onClick={column.getToggleSortingHandler()} />
      ),
      cell: ({ row }) => <span className="font-medium">{row.original.course_code}</span>,
    },
    {
      accessorKey: "semester",
      header: ({ column }) => (
        <SortHeader label="Semester" onClick={column.getToggleSortingHandler()} />
      ),
    },
    {
      accessorKey: "angkatan",
      header: ({ column }) => (
        <SortHeader label="Angkatan" onClick={column.getToggleSortingHandler()} />
      ),
      cell: ({ row }) => (
        <span className="font-mono tabular-nums">{row.original.angkatan ?? "—"}</span>
      ),
    },
    {
      accessorKey: "class_section",
      header: ({ column }) => (
        <SortHeader label="Kelas" onClick={column.getToggleSortingHandler()} />
      ),
      cell: ({ row }) => row.original.class_section ?? "—",
    },
    {
      accessorKey: "student_count",
      header: ({ column }) => (
        <SortHeader label="Mahasiswa" onClick={column.getToggleSortingHandler()} />
      ),
      cell: ({ row }) => (
        <span className="font-mono tabular-nums">{row.original.student_count}</span>
      ),
    },
    {
      accessorKey: "component_count",
      header: ({ column }) => (
        <SortHeader label="Komponen" onClick={column.getToggleSortingHandler()} />
      ),
      cell: ({ row }) => (
        <span className="font-mono tabular-nums">{row.original.component_count}</span>
      ),
    },
    {
      accessorKey: "status",
      header: "Status",
      enableSorting: false,
      cell: ({ row }) => {
        const status = importStatusBadge(row.original.status)
        return <Badge variant={status.variant}>{status.label}</Badge>
      },
    },
    {
      id: "created_at",
      accessorFn: (row) => row.created_at,
      header: ({ column }) => (
        <SortHeader label="Diimpor pada" onClick={column.getToggleSortingHandler()} />
      ),
      cell: ({ row }) => (
        <span className="tabular-nums">
          {new Date(row.original.created_at).toLocaleString("id-ID")}
        </span>
      ),
    },
    {
      id: "actions",
      header: () => <div className="text-right">Aksi</div>,
      enableSorting: false,
      cell: ({ row }) => (
        <RowActions
          triggerId={`import-action-${row.original.id}`}
          triggerLabel={`Aksi untuk ${row.original.course_code}`}
        >
          <DropdownMenuItem onSelect={() => onEdit(row.original)}>Ubah</DropdownMenuItem>
          <DropdownMenuItem variant="destructive" onSelect={() => onDelete(row.original)}>
            Hapus
          </DropdownMenuItem>
        </RowActions>
      ),
    },
  ]
}
