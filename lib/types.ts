export type UserRole = "admin" | "viewer"

export type User = {
  id: string
  email: string
  full_name: string | null
  is_active: boolean
  role: UserRole | string
  created_at: string
}

export type TokenResponse = {
  access_token: string
  token_type: string
}

export type ImportBatch = {
  id: string
  course_code: string
  semester: string
  class_section: string | null
  filename: string
  status: string
  student_count: number
  component_count: number
  created_at: string
}

export type ImportErrorItem = {
  row: number | null
  column: string | null
  message: string
}

export type Cpl = {
  id: string
  code: string
  title: string
}

export type SubCpmk = {
  id: string
  code: string
  title: string
  simkur_code: string | null
}

export type CplContribution = {
  cpl: Cpl
  weight: number | null
}

export type CpmkTree = {
  id: string
  code: string
  title: string
  cpl_contributions: CplContribution[]
  sub_cpmks: SubCpmk[]
}

export type CourseMapping = {
  course_code: string
  course_name: string | null
  cpmks: CpmkTree[]
}

export type MappingSeedResult = {
  course_code: string
  cpl_count: number
  cpmk_count: number
  sub_cpmk_count: number
  components_linked: number
}

export type StudentCplItem = {
  code: string
  title: string
  percent: number | null
}

export type StudentCpmkItem = {
  code: string
  title: string
  percent: number | null
  sub_cpmks: Record<
    string,
    { code: string; title: string; score: number | null }
  >
}

export type StudentCplBreakdown = {
  nim: string
  name: string | null
  course_code: string
  semester: string | null
  formula_version: string
  threshold_percent: number | null
  cpls: StudentCplItem[]
  cpmks: StudentCpmkItem[]
}

export type StudentPortfolio = {
  nim: string
  name: string | null
  formula_version: string
  threshold_percent: number
  courses: StudentCplBreakdown[]
}

export type CpmkContributor = {
  cpmk_code: string
  cpmk_title: string
  cpmk_percent: number | null
  weight: number | null
  contribution_estimate: number | null
}

export type CplAggregateItem = {
  code: string
  title: string
  percent: number | null
  student_count: number
  met_threshold: boolean
  contributors: CpmkContributor[]
}

export type CourseCplSummary = {
  course_code: string
  course_name: string | null
  semester: string | null
  threshold_percent: number
  student_count: number
  formula_version: string
  cpls: CplAggregateItem[]
}
