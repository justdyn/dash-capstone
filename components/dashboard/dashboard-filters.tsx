"use client"

import { SearchFilterBar, type ResultCount } from "@/components/filters/search-filter-bar"
import { splitFilterValues, type FilterValues, type SearchFilter } from "@/lib/filter-values"
import { useApi } from "@/hooks/use-api"
import { useFilters } from "@/hooks/use-filters"
import type { FiltersRead } from "@/lib/types"

type FilterOptions = {
  cpls: { code: string; title: string }[]
  courses: { code: string; name: string | null }[]
  followup_targets: string[]
  target_semesters: string[]
}

const SEARCH = {
  ringkasan: ["r_q", "Cari CPL atau mata kuliah…"],
  peta: ["p_q", "Cari CPL, CPMK, atau mata kuliah…"],
  kelas: ["k_q", "Cari NIM atau nama mahasiswa…"],
  "tindak-lanjut": ["t_q", "Cari tindakan atau PIC…"],
} as const

export function DashboardFilters({ tab, catalog, pending, resultCount }: {
  tab: keyof typeof SEARCH
  catalog: FiltersRead | null
  pending?: boolean
  resultCount?: ResultCount
}) {
  const { params, setFilters } = useFilters()
  const options = useApi<FilterOptions>(tab === "tindak-lanjut" ? "/api/v1/followups/form-options" : null)
  const courses = catalog?.courses ?? []
  const latest = catalog?.latest_course || courses[0] || ""
  const [queryKey, placeholder] = SEARCH[tab]

  function select(id: string, label: string, defaultLabel: string, items: (string | number)[] = []): Extract<SearchFilter, { type: "select" }> {
    return {
      id, label, type: "select", value: params.get(id) ?? "", defaultValue: "",
      options: [{ value: "", label: defaultLabel }, ...items.map((item) => ({ value: String(item), label: String(item) }))],
    }
  }

  let fields: SearchFilter[]
  switch (tab) {
    case "peta":
      fields = [
        select("p_status", "Status pemetaan", "Semua status", ["RESMI", "ESTIMASI"]),
        { id: "p_unset", label: "Hanya semester belum diisi", type: "switch", value: ["1", "true"].includes(params.get("p_unset") ?? ""), defaultValue: false },
      ]
      break
    case "kelas":
      fields = [
        select("k_course", "Mata kuliah", latest ? `Impor terbaru · ${latest}` : "Belum ada impor", courses),
        select("k_semester", "Semester", "Terbaru", catalog?.semesters),
        select("k_class", "Kelas", "Kelas terbaru", catalog?.classes),
        { id: "k_view", label: "Hanya mahasiswa yang perlu perhatian", type: "switch", value: params.get("k_view") === "outlier", defaultValue: false },
      ]
      break
    case "tindak-lanjut": {
      const targets = [...new Set([...(options.data?.followup_targets ?? []), ...(options.data?.target_semesters ?? []), ...(catalog?.semesters ?? [])])]
      const statuses = splitFilterValues(params.get("t_status"))
      fields = [
        { id: "t_status", label: "Status", type: "multi", value: statuses.toSorted(), defaultValue: [], options: [
          { value: "ON_TRACK", label: "Terbuka" },
          { value: "OVERDUE", label: "Lewat target" },
          { value: "SELESAI", label: "Selesai" },
          ...(statuses.includes("OPEN") ? [{ value: "OPEN", label: "Semua tindak lanjut terbuka" }] : []),
        ] },
        { ...select("t_cpl", "CPL", "Semua CPL"), options: [
          { value: "", label: "Semua CPL" },
          ...(options.data?.cpls ?? []).map(({ code, title }) => ({ value: code, label: `${code} · ${title}` })),
        ] },
        select("t_course", "Mata kuliah", "Semua mata kuliah", [...new Set([...courses, ...(options.data?.courses ?? []).map((course) => course.code)])]),
        select("t_target", "Semester target", "Semua target", targets),
      ]
      break
    }
    case "ringkasan": {
      const courseOnly = (values: FilterValues) => values.scope === "mk"
      fields = [
        { ...select("scope", "Cakupan", "Prodi"), value: params.get("scope") === "mk" ? "mk" : "", options: [
          { value: "", label: "Prodi" },
          { value: "mk", label: "Mata kuliah" },
        ] },
        select("semester", "Semester", "Terbaru", catalog?.semesters),
        select("angkatan", "Angkatan", "Semua angkatan", catalog?.angkatan),
        { ...select("course", "Mata kuliah", courses[0] ? `Bawaan · ${courses[0]}` : "Pilih mata kuliah", courses), when: courseOnly },
        { ...select("class", "Kelas", "Semua kelas", catalog?.classes), when: courseOnly },
      ]
    }
  }

  return (
    <SearchFilterBar
      search={{ value: params.get(queryKey) ?? "", onChange: (value) => setFilters({ [queryKey]: value }), placeholder, ariaLabel: placeholder.slice(0, -1) }}
      filters={fields}
      onFiltersChange={(values) => setFilters(Object.fromEntries(Object.entries(values).map(([id, value]) => [
        id,
        id === "k_view" ? (value ? "outlier" : "") :
          typeof value === "boolean" ? (value ? "1" : "") :
          Array.isArray(value) ? value.join(",") : value,
      ])))}
      onResetAll={() => setFilters(Object.fromEntries([queryKey, ...fields.map(({ id }) => id)].map((id) => [id, ""])))}
      pending={pending || options.loading}
      resultCount={resultCount}
    />
  )
}
