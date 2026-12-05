"use client"

import * as React from "react"
import type { MouseEventHandler } from "react"

import {
  type ColumnDef,
  type PaginationState,
  type RowData,
  type SortingState,
  Subscribe,
  useTable,
} from "@tanstack/react-table"
import { MoreHorizontal } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Spinner } from "@/components/ui/spinner"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { dataTableFeatures, type DataTableFeatures } from "@/lib/data-table-features"
import { pageWindow } from "@/lib/page-window"

const PAGE_SIZES = [10, 20, 30, 40, 50]

function preventPaginationNavigation(event: React.MouseEvent<HTMLAnchorElement>) {
  event.preventDefault()
}

export function SortHeader({
  label,
  onClick,
}: {
  label: string
  onClick: MouseEventHandler<HTMLButtonElement> | undefined
}) {
  return (
    <Button variant="ghost" size="sm" className="-ml-2" onClick={onClick}>
      {label}
    </Button>
  )
}

export function selectionColumn<TData extends RowData>({
  ariaLabelAll,
  ariaLabelRow,
}: {
  ariaLabelAll: string
  ariaLabelRow: (row: TData) => string
}): ColumnDef<DataTableFeatures, TData> {
  return {
    id: "select",
    header: ({ table }) => (
      <Subscribe
        source={table.atoms.rowSelection}
        selector={() =>
          table.getIsAllPageRowsSelected() ||
          (table.getIsSomePageRowsSelected() &&
            !table.getIsAllPageRowsSelected() &&
            "indeterminate")
        }
      >
        {(checked) => (
          <Checkbox
            checked={checked}
            onCheckedChange={(value) => table.toggleAllPageRowsSelected(!!value)}
            aria-label={ariaLabelAll}
          />
        )}
      </Subscribe>
    ),
    cell: ({ row }) => (
      <Subscribe
        source={row.table.atoms.rowSelection}
        selector={(selection) => Boolean(selection?.[row.id])}
      >
        {(checked) => (
          <Checkbox
            checked={checked}
            onCheckedChange={(value) => row.toggleSelected(!!value)}
            aria-label={ariaLabelRow(row.original)}
          />
        )}
      </Subscribe>
    ),
    enableSorting: false,
  }
}

export function RowActions({
  triggerId,
  triggerLabel,
  children,
}: {
  triggerId: string
  triggerLabel: string
  children: React.ReactNode
}) {
  return (
    <div className="text-right">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button id={triggerId} variant="ghost" size="icon-sm" aria-label={triggerLabel}>
            <MoreHorizontal />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">{children}</DropdownMenuContent>
      </DropdownMenu>
    </div>
  )
}

export function DataTable<TData extends RowData>({
  data,
  columns,
  getRowId,
  loading,
  emptyLabel,
  initialSorting,
  rowsPerPageId,
  rowsPerPageLabel = "Baris per halaman",
  pageLabel,
  toolbar,
}: {
  data: TData[]
  columns: ColumnDef<DataTableFeatures, TData>[]
  getRowId: (row: TData) => string
  loading: boolean
  emptyLabel: string
  initialSorting?: SortingState
  rowsPerPageId: string
  rowsPerPageLabel?: string
  pageLabel?: (current: number, count: number) => string
  toolbar?: (api: { setPageIndex: (index: number) => void }) => React.ReactNode
}) {
  const [rowSelection, setRowSelection] = React.useState({})
  const [sorting, setSorting] = React.useState<SortingState>(initialSorting ?? [])
  const [pagination, setPagination] = React.useState<PaginationState>({
    pageIndex: 0,
    pageSize: 10,
  })
  const maxIndex = Math.max(Math.ceil(data.length / pagination.pageSize) - 1, 0)
  if (pagination.pageIndex > maxIndex) {
    setPagination({ ...pagination, pageIndex: maxIndex })
  }
  const pageIndex = Math.min(pagination.pageIndex, maxIndex)

  const table = useTable({
    features: dataTableFeatures,
    data,
    columns,
    state: {
      rowSelection,
      sorting,
      pagination: { pageIndex, pageSize: pagination.pageSize },
    },
    getRowId,
    enableRowSelection: true,
    autoResetPageIndex: false,
    onRowSelectionChange: setRowSelection,
    onSortingChange: setSorting,
    onPaginationChange: setPagination,
  })

  const pageCount = Math.max(table.getPageCount(), 1)
  const currentPage = Math.min(table.state.pagination.pageIndex + 1, pageCount)
  const pageNumbers = pageWindow(currentPage, pageCount)
  const rows = table.getRowModel().rows
  const pageText = pageLabel
    ? pageLabel(currentPage, pageCount)
    : `Halaman ${currentPage} dari ${pageCount}`

  return (
    <Card>
      {toolbar ? (
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex w-full min-w-0 flex-col gap-2 sm:flex-row sm:items-center">
            {toolbar({ setPageIndex: (index) => table.setPageIndex(index) })}
          </div>
        </CardHeader>
      ) : null}
      <CardContent className="flex flex-col gap-4 px-0">
        <Table className="text-sm **:data-[slot='table-cell']:px-4 **:data-[slot='table-head']:px-4 **:data-[slot='table-cell']:py-4">
          <TableHeader className="border-t **:data-[slot='table-head']:h-11 **:data-[slot='table-head']:font-medium **:data-[slot='table-head']:text-foreground **:data-[slot='table-head']:text-sm">
            {table.getHeaderGroups().map((headerGroup) => (
              <TableRow key={headerGroup.id}>
                {headerGroup.headers.map((header) => (
                  <TableHead key={header.id}>
                    {header.isPlaceholder ? null : <table.FlexRender header={header} />}
                  </TableHead>
                ))}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody className="**:data-[slot='table-row']:border-border/50 **:data-[slot='table-row']:hover:bg-transparent">
            {loading ? (
              <TableRow>
                <TableCell colSpan={table.getAllLeafColumns().length} className="h-24 text-center">
                  <Spinner className="mx-auto size-4" />
                </TableCell>
              </TableRow>
            ) : rows.length ? (
              rows.map((row) => (
                <TableRow
                  key={row.id}
                  data-state={table.state.rowSelection[row.id] ? "selected" : undefined}
                >
                  {row.getAllCells().map((cell) => (
                    <TableCell key={cell.id}>
                      <table.FlexRender cell={cell} />
                    </TableCell>
                  ))}
                </TableRow>
              ))
            ) : emptyLabel ? (
              <TableRow>
                <TableCell
                  colSpan={table.getAllLeafColumns().length}
                  className="h-24 text-center text-muted-foreground"
                >
                  {emptyLabel}
                </TableCell>
              </TableRow>
            ) : null}
          </TableBody>
        </Table>
        <div className="flex flex-col gap-3 px-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4 text-sm text-muted-foreground">
            <div className="flex items-center gap-2">
              <label htmlFor={rowsPerPageId}>{rowsPerPageLabel}</label>
              <Select
                value={`${table.state.pagination.pageSize}`}
                onValueChange={(value) => table.setPageSize(Number(value))}
              >
                <SelectTrigger className="h-8 w-20" id={rowsPerPageId}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PAGE_SIZES.map((pageSize) => (
                    <SelectItem key={pageSize} value={`${pageSize}`}>
                      {pageSize}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <span>{pageText}</span>
          </div>
          <Pagination className="mx-0 w-auto justify-start sm:justify-end">
            <PaginationContent>
              <PaginationItem>
                <PaginationPrevious
                  href="#"
                  text=""
                  aria-label="Halaman sebelumnya"
                  aria-disabled={!table.getCanPreviousPage()}
                  tabIndex={table.getCanPreviousPage() ? undefined : -1}
                  className={
                    !table.getCanPreviousPage() ? "pointer-events-none opacity-50" : undefined
                  }
                  onClick={(event) => {
                    preventPaginationNavigation(event)
                    if (table.getCanPreviousPage()) table.previousPage()
                  }}
                />
              </PaginationItem>
              {pageNumbers[0] > 1 ? (
                <PaginationItem>
                  <PaginationEllipsis />
                </PaginationItem>
              ) : null}
              {pageNumbers.map((pageNumber) => (
                <PaginationItem key={`page-${pageNumber}`}>
                  <PaginationLink
                    href="#"
                    isActive={table.state.pagination.pageIndex === pageNumber - 1}
                    onClick={(event) => {
                      preventPaginationNavigation(event)
                      table.setPageIndex(pageNumber - 1)
                    }}
                  >
                    {pageNumber}
                  </PaginationLink>
                </PaginationItem>
              ))}
              {pageNumbers[pageNumbers.length - 1] < pageCount ? (
                <PaginationItem>
                  <PaginationEllipsis />
                </PaginationItem>
              ) : null}
              <PaginationItem>
                <PaginationNext
                  href="#"
                  text=""
                  aria-label="Halaman berikutnya"
                  aria-disabled={!table.getCanNextPage()}
                  tabIndex={table.getCanNextPage() ? undefined : -1}
                  className={!table.getCanNextPage() ? "pointer-events-none opacity-50" : undefined}
                  onClick={(event) => {
                    preventPaginationNavigation(event)
                    if (table.getCanNextPage()) table.nextPage()
                  }}
                />
              </PaginationItem>
            </PaginationContent>
          </Pagination>
        </div>
      </CardContent>
    </Card>
  )
}
