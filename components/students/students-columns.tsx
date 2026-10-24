import type { ColumnDef } from "@tanstack/react-table"
import Link from "next/link"

import { SortHeader } from "@/components/data-table/data-table"
import type { DataTableFeatures } from "@/lib/data-table-features"
import type { StudentListItem } from "@/lib/types"

export function studentColumns(): ColumnDef<DataTableFeatures, StudentListItem>[] {
  return [
    {
      accessorKey: "nim",
      header: ({ column }) => (
        <SortHeader label="NIM" onClick={column.getToggleSortingHandler()} />
      ),
      cell: ({ row }) => (
        <Link
          href={`/students/${row.original.nim}`}
          className="font-mono underline underline-offset-2"
        >
          {row.original.nim}
        </Link>
      ),
    },
    {
      accessorKey: "name",
      header: ({ column }) => (
        <SortHeader label="Nama" onClick={column.getToggleSortingHandler()} />
      ),
      cell: ({ row }) => row.original.name || "—",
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
      id: "cpl",
      accessorFn: (row) => row.cpl_met,
      header: ({ column }) => (
        <SortHeader label="CPL tercapai" onClick={column.getToggleSortingHandler()} />
      ),
      cell: ({ row }) => (
        <div>
          {row.original.cpl_met} dari {row.original.cpl_total}
          <div className="text-sm text-muted-foreground">ambang 70%</div>
        </div>
      ),
    },
  ]
}
