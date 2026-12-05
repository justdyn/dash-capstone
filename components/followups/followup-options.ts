import type { Followup, FollowupEvaluation } from "@/lib/types"

export type FollowupSemester = { value: string; key: number }

export type FollowupFormOptions = {
  cpls: { code: string; title: string; percent: number | null; status: string; below_threshold: boolean }[]
  courses: {
    code: string
    name: string | null
    percent: number | null
    mapping_status: string
    cpl_codes: string[]
    semesters: FollowupSemester[]
  }[]
  sub_cpmks: { code: string; title: string; percent: number | null }[]
  semesters: FollowupSemester[]
  target_semesters: string[]
  pic_suggestions: string[]
  threshold_percent: number
  defaults: { semester: string | null; semester_target: string | null }
}

export type EvaluatedFollowup = Followup & {
  evaluation?: FollowupEvaluation | null
  latest_semester_key?: number
}

export function semesterKey(value: string) {
  const match = /^(Ganjil|Genap)\s+(\d{4})\/\d{4}$/.exec(value.trim())
  return match ? Number(match[2]) * 10 + (match[1] === "Ganjil" ? 1 : 2) : 0
}

export function followupStatus(item: Pick<EvaluatedFollowup, "status" | "semester_target_key" | "latest_semester_key">, latestSemesterKey?: number) {
  const latest = latestSemesterKey ?? item.latest_semester_key ?? 0
  if (item.status === "OPEN" && item.semester_target_key > 0 && item.semester_target_key < latest) return "Lewat target"
  return item.status
}
