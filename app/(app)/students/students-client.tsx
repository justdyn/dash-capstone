"use client"

import { useMemo } from "react"

import { DataTable } from "@/components/data-table/data-table"
import { normalizeSearch } from "@/lib/filter-values"
import { SearchFilterBar } from "@/components/filters/search-filter-bar"
import { studentColumns } from "@/components/students/students-columns"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { useApi } from "@/hooks/use-api"
import { useFilters } from "@/hooks/use-filters"
import type { StudentListResp, FiltersRead } from "@/lib/types"

export function StudentsClient() {
  const { filters, params, setFilters } = useFilters()
  const year = Number.parseInt(filters.angkatan, 10)
  const angkatan = Number.isNaN(year) ? "" : String(year)
  const search = normalizeSearch(params.get("q") ?? "")

  const query = new URLSearchParams()
  if (angkatan) query.set("angkatan", angkatan)
  if (search) query.set("q", search)
  const studentsPath = `/api/v1/students${query.size ? `?${query}` : ""}`

  const { data, error, loading, retry } = useApi<StudentListResp>(studentsPath)
  const catalog = useApi<FiltersRead>("/api/v1/filters")
  const columns = useMemo(() => studentColumns(), [])
  const hasFilters = Boolean(angkatan || search)

  return (
    <div className="@container/main flex flex-col gap-4 md:gap-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Mahasiswa</h1>
        <p className="text-sm text-muted-foreground">Capaian CPL per mahasiswa.</p>
      </div>

      {(error || catalog.error) && (
        <Alert variant="destructive">
          <AlertDescription>
            {error ? "Gagal memuat mahasiswa." : "Gagal memuat pilihan angkatan."}{" "}
            <Button variant="outline" size="sm" onClick={error ? retry : catalog.retry} type="button">
              Coba lagi
            </Button>
          </AlertDescription>
        </Alert>
      )}

      <DataTable
        data={data?.students ?? []}
        columns={columns}
        getRowId={(row) => row.nim}
        loading={loading}
        emptyLabel={hasFilters || error ? "" : "Belum ada mahasiswa."}
        initialSorting={[{ id: "angkatan", desc: true }]}
        rowsPerPageId="students-rows-per-page"
        toolbar={({ setPageIndex }) => {
          const apply = (values: Record<string, string>) => {
            setFilters(values)
            setPageIndex(0)
          }
          return (
            <SearchFilterBar
              search={{ value: search, onChange: (value) => apply({ q: value }), placeholder: "Cari NIM atau nama mahasiswa…", ariaLabel: "Cari mahasiswa" }}
              filters={[{
                id: "angkatan", type: "select", label: "Angkatan", value: angkatan, defaultValue: "",
                options: [
                  { value: "", label: "Semua angkatan" },
                  ...(catalog.data?.angkatan ?? []).toSorted((a, b) => b - a).map((item) => ({ value: String(item), label: String(item) })),
                ],
              }]}
              onFiltersChange={(values) => apply({ angkatan: String(values.angkatan) })}
              onResetAll={() => apply({ angkatan: "", q: "" })}
              pending={loading || catalog.loading}
              resultCount={data ? { shown: data.students.length, noun: "mahasiswa" } : undefined}
            />
          )
        }}
      />
    </div>
  )
}
