export type CourseCplSummary = {
  course_code: string
  course_name: string | null
  semester: string | null
  threshold_percent: number
  student_count: number
  formula_version: string
  cpls: {
    code: string
    title: string
    percent: number | null
    student_count: number
    met_threshold: boolean
  }[]
}

function quote(s: string): string {
  if (/[",\n]/.test(s)) return '"' + s.replace(/"/g, '""') + '"'
  return s
}

export function courseSummaryToCsv(summary: CourseCplSummary, exportedAt: string): string {
  const header = "course_code,course_name,semester,threshold_percent,student_count,formula_version,cpl_code,cpl_title,percent,cpl_student_count,met_threshold"
  const rows: string[] = []
  for (const cpl of summary.cpls) {
    const percentCell = cpl.percent === null ? "" : String(cpl.percent)
    rows.push([
      quote(String(summary.course_code)),
      quote(summary.course_name ?? ""),
      quote(summary.semester ?? ""),
      String(summary.threshold_percent),
      String(summary.student_count),
      quote(String(summary.formula_version)),
      quote(cpl.code),
      quote(cpl.title),
      percentCell,
      String(cpl.student_count),
      String(cpl.met_threshold),
    ].join(","))
  }
  return "﻿exported_at," + quote(exportedAt) + "\n" + header + "\n" + rows.join("\n") + (rows.length ? "\n" : "")
}
