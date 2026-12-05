export type DashFilters = {
  semester: string
  class: string
  angkatan: string
  course: string
}

export function parseFilters(params: URLSearchParams): DashFilters {
  return {
    semester: params.get("semester") ?? "",
    class: params.get("class") ?? "",
    angkatan: params.get("angkatan") ?? "",
    course: params.get("course") ?? "",
  }
}

export function updateDashboardParams(params: Pick<URLSearchParams, "toString">, values: Record<string, string | undefined>) {
  const next = new URLSearchParams(params.toString())
  for (const [key, value] of Object.entries(values)) {
    if (value) next.set(key, value)
    else next.delete(key)
  }
  return next
}

export function classRedirectQuery(params: URLSearchParams) {
  return updateDashboardParams(params, {
    tab: "kelas",
    k_course: params.get("k_course") ?? params.get("course") ?? "",
    k_class: params.get("k_class") ?? params.get("class") ?? "",
    k_semester: params.get("k_semester") ?? params.get("semester") ?? "",
    course: "",
    class: "",
    semester: "",
  })
}

export function statusLabel(status: string): string {
  if (status === "TERCAPAI") return "Tercapai"
  if (status === "BELUM") return "Belum tercapai"
  if (status === "N_KECIL") return "Data terlalu sedikit"
  return status
}

export function formatMetric(value: number | null | undefined, digits = 1): string {
  if (value == null || Number.isNaN(value)) return "—"
  return value.toLocaleString("id-ID", { minimumFractionDigits: digits, maximumFractionDigits: digits })
}

export function formatPercent(value: number | null): string {
  return value === null ? "—" : `${value.toLocaleString("id-ID", { maximumFractionDigits: 1 })}%`
}

export function metricsQuery(filters: DashFilters): string | null {
  if (!filters.course) return null
  const params = new URLSearchParams({
    course_code: filters.course,
  })
  if (filters.semester) params.set("semester", filters.semester)
  if (filters.class) params.set("class_section", filters.class)
  if (filters.angkatan) params.set("angkatan", filters.angkatan)
  return params.toString()
}
