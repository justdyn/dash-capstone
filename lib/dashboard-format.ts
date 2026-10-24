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

export function statusLabel(status: string): string {
  if (status === "TERCAPAI") return "Tercapai"
  if (status === "BELUM") return "Belum tercapai"
  if (status === "N_KECIL") return "Data terlalu sedikit"
  return status
}

export function formatMetric(value: number | null | undefined, digits = 1): string {
  if (value == null || Number.isNaN(value)) return "—"
  return value.toFixed(digits)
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
