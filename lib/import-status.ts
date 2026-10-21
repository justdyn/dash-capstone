export function importStatusBadge(status: string): {
  label: string
  variant: "default" | "destructive"
} {
  if (status === "success") return { label: "Berhasil", variant: "default" }
  return { label: status, variant: "destructive" }
}

type ImportBatchFilterRow = {
  course_code: string
  semester: string
  class_section: string | null
  filename: string
  status: string
}

export function filterImportBatches<T extends ImportBatchFilterRow>(
  batches: T[],
  query: string,
  status: string
): T[] {
  const needle = query.trim().toLowerCase()
  return batches.filter((batch) => {
    if (status !== "all" && batch.status !== status) return false
    if (!needle) return true
    return [batch.course_code, batch.semester, batch.class_section ?? "", batch.filename]
      .join(" ")
      .toLowerCase()
      .includes(needle)
  })
}
