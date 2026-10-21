import type {
  CourseCplSummary,
  CourseMapping,
  ImportBatch,
  ImportErrorItem,
  MappingSeedResult,
  StudentCplBreakdown,
  StudentPortfolio,
  TokenResponse,
  User,
} from "@/lib/types"

const TOKEN_KEY = "dash_access_token"

export function getApiBaseUrl(): string {
  return process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000"
}

export function getToken(): string | null {
  if (typeof window === "undefined") return null
  return sessionStorage.getItem(TOKEN_KEY)
}

export function setToken(token: string): void {
  sessionStorage.setItem(TOKEN_KEY, token)
}

export function clearToken(): void {
  sessionStorage.removeItem(TOKEN_KEY)
}

async function parseError(res: Response): Promise<string> {
  try {
    const data = (await res.json()) as { detail?: string | { msg?: string }[] }
    if (typeof data.detail === "string") return data.detail
    if (Array.isArray(data.detail) && data.detail[0]?.msg)
      return data.detail[0].msg
  } catch {
    /* ignore */
  }
  return res.statusText || "Request failed"
}

export async function login(
  email: string,
  password: string
): Promise<TokenResponse> {
  const body = new URLSearchParams()
  body.set("username", email)
  body.set("password", password)

  const res = await fetch(`${getApiBaseUrl()}/api/v1/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
  })
  if (!res.ok) throw new Error(await parseError(res))
  return res.json() as Promise<TokenResponse>
}

export async function fetchMe(token?: string): Promise<User> {
  const access = token ?? getToken()
  if (!access) throw new Error("Not authenticated")

  const res = await fetch(`${getApiBaseUrl()}/api/v1/users/me`, {
    headers: { Authorization: `Bearer ${access}` },
  })
  if (!res.ok) throw new Error(await parseError(res))
  return res.json() as Promise<User>
}

export class ImportValidationError extends Error {
  errors: ImportErrorItem[]

  constructor(message: string, errors: ImportErrorItem[]) {
    super(message)
    this.errors = errors
  }
}

export async function importSimkur(
  token: string,
  file: File,
  semester: string,
  courseCode?: string,
  classSection?: string
): Promise<ImportBatch> {
  const body = new FormData()
  body.set("file", file)
  body.set("semester", semester)
  if (courseCode?.trim()) body.set("course_code", courseCode.trim())
  if (classSection?.trim()) body.set("class_section", classSection.trim())

  const res = await fetch(`${getApiBaseUrl()}/api/v1/imports/simkur`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    body,
  })
  if (!res.ok) {
    let message = await parseError(res)
    let errors: ImportErrorItem[] = []
    try {
      const data = (await res.json()) as {
        detail?: string
        errors?: ImportErrorItem[]
      }
      if (data.detail) message = data.detail
      if (Array.isArray(data.errors)) errors = data.errors
    } catch {
      /* ignore */
    }
    if (errors.length) throw new ImportValidationError(message, errors)
    throw new Error(message)
  }
  return res.json() as Promise<ImportBatch>
}

export async function deleteImport(token: string, id: string): Promise<void> {
  const res = await fetch(`${getApiBaseUrl()}/api/v1/imports/${id}`, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${token}` },
  })
  if (!res.ok) throw new Error(await parseError(res))
}

export async function listImports(token: string): Promise<ImportBatch[]> {
  const res = await fetch(`${getApiBaseUrl()}/api/v1/imports`, {
    headers: { Authorization: `Bearer ${token}` },
  })
  if (!res.ok) throw new Error(await parseError(res))
  return res.json() as Promise<ImportBatch[]>
}

export async function fetchCourseMapping(
  token: string,
  courseCode: string
): Promise<CourseMapping> {
  const res = await fetch(
    `${getApiBaseUrl()}/api/v1/courses/${encodeURIComponent(courseCode)}/cpmk`,
    { headers: { Authorization: `Bearer ${token}` } }
  )
  if (!res.ok) throw new Error(await parseError(res))
  return res.json() as Promise<CourseMapping>
}

export async function seedDefaultMapping(
  token: string
): Promise<MappingSeedResult> {
  const res = await fetch(`${getApiBaseUrl()}/api/v1/mapping/seed`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
  })
  if (!res.ok) throw new Error(await parseError(res))
  return res.json() as Promise<MappingSeedResult>
}

export async function fetchCourseCplSummary(
  token: string,
  courseCode: string,
  semester?: string,
  angkatan?: number,
  includeContributors?: boolean
): Promise<CourseCplSummary> {
  const params = new URLSearchParams({ course_code: courseCode })
  if (semester) params.set("semester", semester)
  if (angkatan != null) params.set("angkatan", String(angkatan))
  if (includeContributors) params.set("include_contributors", "true")
  const res = await fetch(
    `${getApiBaseUrl()}/api/v1/aggregates/cpl?${params}`,
    {
      headers: { Authorization: `Bearer ${token}` },
    }
  )
  if (!res.ok) throw new Error(await parseError(res))
  return res.json() as Promise<CourseCplSummary>
}

export async function fetchStudentCplBreakdown(
  token: string,
  nim: string,
  courseCode: string,
  semester?: string
): Promise<StudentCplBreakdown> {
  const params = new URLSearchParams({ course_code: courseCode })
  if (semester) params.set("semester", semester)
  const res = await fetch(
    `${getApiBaseUrl()}/api/v1/aggregates/students/${encodeURIComponent(nim)}?${params}`,
    { headers: { Authorization: `Bearer ${token}` } }
  )
  if (!res.ok) throw new Error(await parseError(res))
  return res.json() as Promise<StudentCplBreakdown>
}

export async function fetchStudentPortfolio(
  token: string,
  nim: string,
  semester?: string
): Promise<StudentPortfolio> {
  const params = new URLSearchParams()
  if (semester) params.set("semester", semester)
  const qs = params.toString()
  const res = await fetch(
    `${getApiBaseUrl()}/api/v1/aggregates/students/${encodeURIComponent(nim)}/portfolio${qs ? `?${qs}` : ""}`,
    { headers: { Authorization: `Bearer ${token}` } }
  )
  if (!res.ok) throw new Error(await parseError(res))
  return res.json() as Promise<StudentPortfolio>
}
