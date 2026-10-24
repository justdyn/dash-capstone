"use client"

import { useSearchParams, useRouter, usePathname } from "next/navigation"
import * as React from "react"

import { DataTable } from "@/components/data-table/data-table"
import { studentColumns } from "@/components/students/students-columns"
import { useApi } from "@/hooks/use-api"
import { StudentListResp, FiltersRead } from "@/lib/types"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Alert, AlertDescription } from "@/components/ui/alert"

export function StudentsClient() {
  const router = useRouter()
  const pathname = usePathname()
  const search = useSearchParams()
  const angkatanParam = search.get("angkatan")
  const qParam = search.get("q") || ""
  const angkatan = angkatanParam ? parseInt(angkatanParam, 10) : null

  const query = new URLSearchParams()
  if (angkatan != null && !Number.isNaN(angkatan)) query.set("angkatan", String(angkatan))
  if (qParam) query.set("q", qParam)
  const queryStr = query.toString()
  const studentsPath = `/api/v1/students${queryStr ? "?" + queryStr : ""}`

  const { data, error, loading, retry } = useApi<StudentListResp>(studentsPath || null)
  const { data: filtersData } = useApi<FiltersRead>("/api/v1/filters")
  const columns = React.useMemo(() => studentColumns(), [])

  const update = (next: { angkatan?: number | null; q?: string }) => {
    const nextQuery = new URLSearchParams()
    if (next.angkatan != null && !Number.isNaN(next.angkatan)) nextQuery.set("angkatan", String(next.angkatan))
    if (next.q != null && next.q !== "") nextQuery.set("q", next.q)
    router.replace(
      `${pathname}${nextQuery.toString() ? "?" + nextQuery.toString() : ""}`,
      { scroll: false },
    )
  }

  return (
    <div className="@container/main flex flex-col gap-4 md:gap-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Mahasiswa</h1>
        <p className="text-sm text-muted-foreground">Capaian CPL per mahasiswa.</p>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertDescription>
            Gagal memuat data.{" "}
            <Button variant="outline" size="sm" onClick={() => retry()} type="button">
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
        emptyLabel="Belum ada mahasiswa pada filter ini."
        initialSorting={[{ id: "angkatan", desc: true }]}
        rowsPerPageId="students-rows-per-page"
        toolbar={({ setPageIndex }) => (
          <>
            <Select
              value={angkatanParam ?? "__all"}
              onValueChange={(v) => {
                update({ angkatan: v === "__all" ? null : parseInt(v, 10), q: qParam })
                setPageIndex(0)
              }}
            >
              <SelectTrigger className="w-48" aria-label="Angkatan">
                <SelectValue placeholder="Semua angkatan" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__all">Semua angkatan</SelectItem>
                {(filtersData?.angkatan || [])
                  .slice()
                  .sort((a, b) => b - a)
                  .map((year) => (
                    <SelectItem key={year} value={String(year)}>
                      {year}
                    </SelectItem>
                  ))}
              </SelectContent>
            </Select>
            <Input
              value={qParam}
              onChange={(e) => {
                update({ angkatan, q: e.target.value })
                setPageIndex(0)
              }}
              placeholder="Cari NIM atau nama…"
              aria-label="NIM atau nama"
              className="sm:w-64"
            />
          </>
        )}
      />
    </div>
  )
}
