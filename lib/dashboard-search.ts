import { normalizeSearch } from "./filter-values.ts"
import { followupStatus, type EvaluatedFollowup } from "../components/followups/followup-options.ts"
import type { ClassSheet } from "./types.ts"

export function matchesDashboardSearch(query: string, ...parts: (string | null | undefined)[]) {
  return normalizeSearch(parts.join(" ")).toLowerCase().includes(normalizeSearch(query).toLowerCase())
}

export function searchProgramCpls<
  Course extends { course_code: string; course_name: string | null },
  Cpl extends { code: string; title: string | null; contributors: Course[] },
>(cpls: Cpl[], query: string): Cpl[] {
  if (!query) return cpls
  return cpls.flatMap((cpl) => {
    if (matchesDashboardSearch(query, cpl.code, cpl.title)) return [cpl]
    const contributors = cpl.contributors.filter((course) => matchesDashboardSearch(query, course.course_code, course.course_name))
    return contributors.length ? [{ ...cpl, contributors }] : []
  })
}

export function isLowClassScore(score: number | null) {
  return score !== null && score <= 25
}

export function matchesClassStudent(student: Pick<ClassSheet["students"][number], "nim" | "name" | "components">, query: string, attention: boolean) {
  return (!attention || student.components.some(isLowClassScore)) &&
    (matchesDashboardSearch(query, student.nim) || matchesDashboardSearch(query, student.name))
}

export function matchesFollowupStatus(item: Pick<EvaluatedFollowup, "status" | "semester_target_key" | "latest_semester_key">, statuses: string[]) {
  if (!statuses.length || statuses.includes(item.status)) return true
  if (item.status !== "OPEN") return false
  return statuses.includes(followupStatus(item) === "Lewat target" ? "OVERDUE" : "ON_TRACK")
}
