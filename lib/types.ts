export type UserRole = "admin" | "dosen" | "viewer"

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
  angkatan: number | null
  created_at: string
}

export type ImportComponentPreview = {
  simkur_code: string
  label: string | null
  suggested_weight: number | null
}

export type ImportErrorItem = {
  row: number | null
  column: string | null
  message: string
}

export type ImportCategoryPreview = {
  name: string
  percent: number
  components: string[]
}

export type ImportPreview = {
  course_code: string | null
  course_name: string | null
  class_section: string | null
  student_count: number
  weight_sum: number | null
  components: ImportComponentPreview[]
  warnings: ImportErrorItem[]
  categories: ImportCategoryPreview[]
}

export type UnmappedComponent = {
  simkur_code: string
  label: string | null
  weight: number
}

export type StudentUpsertSummary = {
  created: number
  updated: number
  unchanged: number
  angkatan_changed: number
}

export type ImportResult = ImportBatch & {
  unmapped_components: UnmappedComponent[]
  mapped_weight_pct: number
  students?: StudentUpsertSummary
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
  mapping_status?: string
  formula_version?: string
  weight_source?: string
  cpmks: CpmkTree[]
}

export type ThresholdRow = {
  id: string
  scope: string
  cpl_code: string | null
  skor_min: number
  proporsi_min: number
  is_official: boolean
  note: string | null
  updated_by: string | null
  updated_by_name: string | null
  updated_at: string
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
  met_threshold?: boolean | null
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

export type StudentComponentScore = {
  code: string
  label: string | null
  score: number | null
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
  scores?: StudentComponentScore[]
}

export type CplProfileItem = {
  code: string
  title: string
  percent: number | null
  met_threshold: boolean
}

export type CplTimelinePoint = {
  study_semester: number
  percent: number | null
  met_threshold: boolean
}

export type CplTimelineItem = {
  code: string
  title: string
  points: CplTimelinePoint[]
}

export type StudentPortfolioTerm = StudentCplBreakdown & {
  study_semester: number | null
}

export type StudentPortfolio = {
  nim: string
  name: string | null
  angkatan: number | null
  formula_version: string
  threshold_percent: number
  terms: StudentPortfolioTerm[]
  cpl_profile: CplProfileItem[]
  cpl_timeline: CplTimelineItem[]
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

export type MetricParams = {
  skor_min: number
  proporsi_min: number
  min_n: number
  is_official: boolean
}

export type UnitMetric = {
  level: "sub_cpmk" | "cpmk" | "cpl" | string
  code: string
  title: string
  course_code?: string | null
  n: number
  rata_skor: number | null
  pct_capai: number | null
  status: "TERCAPAI" | "BELUM" | "N_KECIL" | string
}

export type MetricsResp = {
  formula_version: string
  params: MetricParams
  mapping_status: string
  v1_cpls: CplAggregateItem[]
  units: UnitMetric[]
}

export type TrendPoint = {
  semester: string
  semester_key: number
  class_section: string | null
  level: string
  code: string
  title?: string | null
  n: number
  rata_skor: number | null
  pct_capai: number | null
  status: string
}

export type AssessmentFlag = {
  no: string | null
  nama: string | null
  kategori: string | null
  bobot: number | null
  rata: number | null
  pct_below: number | null
  flag: string | null
}

export type Contributor = {
  level: string
  code: string
  title: string
  course_code: string
  rata_skor: number | null
  pct_capai: number | null
  effective_weight: number
  gap_score: number
  assessments: AssessmentFlag[]
}

export type DistributionResp = {
  bins: { lo: number; hi: number; count: number }[]
  n: number
}

export type SensitivityResp = {
  semester: string | null
  rows: { skor_min: number; pct_capai: number | null; n: number; status: string }[]
}

export type FiltersRead = {
  latest_course?: string | null
  latest_semester_key?: number
  semesters: string[]
  classes: string[]
  angkatan: number[]
  courses: string[]
}

export type Followup = {
  id: string
  cpl_code: string
  course_code: string
  sub_cpmk_code: string | null
  semester: string
  tindakan: string
  pic: string
  semester_target: string
  semester_target_key: number
  status: string
  catatan_peningkatan: string | null
}

export type FollowupEvaluation = {
  followup_id: string
  before: { semester: string; pct_capai: number | null; n: number } | null
  after: { semester: string; pct_capai: number | null; n: number } | null
  delta_pp: number | null
  reason: string | null
}

export type StudentListItem = {
  nim: string
  name: string | null
  angkatan: number | null
  cpl_met: number
  cpl_total: number
}

export type StudentListResp = {
  students: StudentListItem[]
}

export type ClassSheet = {
  meta: {
    nama_mk: string | null
    kode_mk: string | null
    kelas: string | null
    semester: string | null
    batch_id: string | null
    imported_at: string | null
    mapping_status: string | null
  }
  components: { id: string; week: string; label: string; weight: number | null; class_mean: number | null }[]
  kpis: {
    n: number
    weighted_mean: number | null
    weighted_median: number | null
    components_below_70: number
    component_count: number
    low_score_students: number
  }
  students: { nim: string; name: string; components: (number | null)[]; total: number | null }[]
}

export type ProgramContributor = {
    course_code: string
    course_name: string | null
    sks: number | null
    semester_ke: number | null
    mapping_status: string
    n: number
    pct_capai: number | null
    status: string
}

export type ProgramCpl = Omit<UnitMetric, "level" | "title"> & {
  title: string | null
  weighting: "sks" | "equal" | string
  contributors: ProgramContributor[]
}

export type ProgramTrendPoint = TrendPoint & { contributors: ProgramContributor[] }

export type ProgramResp = {
  formula_version: string
  params: MetricParams
  n_students: number
  filters: { semester: string | null; angkatan: number | null }
  cpls: ProgramCpl[]
  excluded_courses: { course_code: string; course_name: string | null; reason: string }[]
  warnings: string[]
}

export type CourseMeta = {
  code: string
  name: string | null
  semester_ke: number | null
  sks: number | null
  mapping_status: string
}

export type CplMapResp = {
  headers: string[]
  rows: {
    cpl_code: string
    cpl_title: string | null
    cpmk_code: string
    cpmk_title: string | null
    semesters: Record<string, string[]>
    unassigned: string[]
    estimasi: boolean
  }[]
  courses: CourseMeta[]
  note: string
}

export type UserAdminCreate = {
  email: string
  full_name: string
  password: string
  role: UserRole
}

export type UserUpdate = Partial<{
  email: string
  full_name: string
  role: UserRole
  is_active: boolean
  password: string
}>
