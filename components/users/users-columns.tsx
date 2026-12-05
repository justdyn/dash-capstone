"use client";

import type { ColumnDef } from "@tanstack/react-table";

import { RowActions, SortHeader } from "@/components/data-table/data-table";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenuItem,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import type { DataTableFeatures } from "@/lib/data-table-features";
import type { User } from "@/lib/types";
import { roleLabel } from "@/lib/user-roles";

export function userColumns(
  currentUserId: string | undefined,
  onEdit: (user: User) => void,
  onToggleActive: (user: User) => void,
): ColumnDef<DataTableFeatures, User>[] {
  return [
    {
      id: "full_name",
      accessorFn: (row) => row.full_name ?? "",
      header: ({ column }) => (
        <SortHeader label="Nama" onClick={column.getToggleSortingHandler()} />
      ),
      cell: ({ row }) => (
        <div className="flex flex-col">
          <span className="font-medium">
            {row.original.full_name || "—"}
            {row.original.id === currentUserId ? (
              <span className="ml-2 text-xs font-normal text-muted-foreground">
                (Anda)
              </span>
            ) : null}
          </span>
          <span className="text-xs text-muted-foreground">
            {row.original.email}
          </span>
        </div>
      ),
    },
    {
      accessorKey: "role",
      header: ({ column }) => (
        <SortHeader label="Peran" onClick={column.getToggleSortingHandler()} />
      ),
      cell: ({ row }) => (
        <Badge
          variant={row.original.role === "admin" ? "default" : "secondary"}
        >
          {roleLabel(row.original.role)}
        </Badge>
      ),
    },
    {
      id: "is_active",
      accessorFn: (row) => (row.is_active ? 1 : 0),
      header: "Status",
      enableSorting: false,
      cell: ({ row }) =>
        row.original.is_active ? (
          <Badge variant="outline">Aktif</Badge>
        ) : (
          <Badge variant="destructive">Nonaktif</Badge>
        ),
    },
    {
      id: "created_at",
      accessorFn: (row) => row.created_at,
      header: ({ column }) => (
        <SortHeader label="Dibuat" onClick={column.getToggleSortingHandler()} />
      ),
      cell: ({ row }) => (
        <span className="tabular-nums">
          {new Date(row.original.created_at).toLocaleDateString("id-ID")}
        </span>
      ),
    },
    {
      id: "actions",
      header: () => <div className="text-right">Aksi</div>,
      enableSorting: false,
      cell: ({ row }) => {
        const self = row.original.id === currentUserId;
        return (
          <RowActions
            triggerId={`user-action-${row.original.id}`}
            triggerLabel={`Aksi untuk ${row.original.full_name ?? row.original.email}`}
          >
            <DropdownMenuItem onSelect={() => onEdit(row.original)}>
              Ubah
            </DropdownMenuItem>
            {self ? null : (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  variant={row.original.is_active ? "destructive" : "default"}
                  onSelect={() => onToggleActive(row.original)}
                >
                  {row.original.is_active ? "Nonaktifkan" : "Aktifkan"}
                </DropdownMenuItem>
              </>
            )}
          </RowActions>
        );
      },
    },
  ];
}
