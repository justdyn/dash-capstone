import type {
  CourseCplSummary,
  ImportBatch,
  ImportErrorItem,
  ImportPreview,
  ImportResult,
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

export class ApiError extends Error {
  fields: Record<string, string>

  constructor(message: string, fields: Record<string, string> = {}) {
    super(message)
    this.fields = fields
  }
}

async function readApiError(res: Response): Promise<ApiError> {
  try {
    const { detail } = (await res.json()) as {
      detail?: string | { field?: string; message?: string; msg?: string; loc?: string[] }[]
    }
    if (typeof detail === "string") return new ApiError(detail)
    if (Array.isArray(detail)) {
      const message = detail[0]?.message ?? detail[0]?.msg
      if (message) {
        const fields: Record<string, string> = {}
        for (const error of detail) {
          const field = error.field ?? error.loc?.at(-1)
          const text = error.message ?? error.msg
          if (field && text) fields[field] = text
        }
        return new ApiError(message, fields)
      }
    }
  } catch {
    /* ignore */
  }
  return new ApiError(res.statusText || "Request failed")
}

async function parseError(res: Response): Promise<string> {
  return (await readApiError(res)).message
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

export async function previewSimkur(token: string, file: File): Promise<ImportPreview> {
  const body = new FormData()
  body.set("file", file)
  const res = await fetch(`${getApiBaseUrl()}/api/v1/imports/simkur/preview`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    body,
  })
  if (!res.ok) {
    let message = res.statusText || "Request failed"
    let errors: ImportErrorItem[] = []
    try {
      const data = (await res.json()) as {
        detail?: string | { msg?: string }[]
        errors?: ImportErrorItem[]
      }
      if (typeof data.detail === "string") message = data.detail
      else if (Array.isArray(data.detail) && data.detail[0]?.msg) message = data.detail[0].msg
      if (Array.isArray(data.errors)) errors = data.errors
    } catch {
      /* ignore */
    }
    if (errors.length) throw new ImportValidationError(message, errors)
    throw new Error(message)
  }
  const data = (await res.json()) as Partial<ImportPreview> & {
    components: ImportPreview["components"]
  }
  return {
    course_code: data.course_code ?? null,
    course_name: data.course_name ?? null,
    class_section: data.class_section ?? null,
    student_count: data.student_count ?? 0,
    weight_sum: data.weight_sum ?? null,
    components: data.components,
    warnings: data.warnings ?? [],
    categories: data.categories ?? [],
  }
}

export async function importSimkur(
  token: string,
  file: File,
  semester: string,
  courseCode: string,
  classSection: string,
  courseName: string | undefined,
  angkatan: number,
  weights: Record<string, number>
): Promise<ImportResult> {
  const body = new FormData()
  body.set("file", file)
  body.set("semester", semester)
  body.set("course_code", courseCode.trim())
  body.set("class_section", classSection.trim())
  body.set("angkatan", String(angkatan))
  body.set("weights", JSON.stringify(weights))
  if (courseName?.trim()) body.set("course_name", courseName.trim())

  const res = await fetch(`${getApiBaseUrl()}/api/v1/imports/simkur`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    body,
  })
  if (!res.ok) {
    let message = res.statusText || "Request failed"
    let errors: ImportErrorItem[] = []
    try {
      const data = (await res.json()) as {
        detail?: string | { msg?: string }[]
        errors?: ImportErrorItem[]
      }
      if (typeof data.detail === "string") message = data.detail
      else if (Array.isArray(data.detail) && data.detail[0]?.msg) message = data.detail[0].msg
      if (Array.isArray(data.errors)) errors = data.errors
    } catch {
      /* ignore */
    }
    if (errors.length) throw new ImportValidationError(message, errors)
    throw new Error(message)
  }
  return res.json() as Promise<ImportResult>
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

export async function apiGet<T>(path: string, signal?: AbortSignal): Promise<T> {
  const token = getToken()
  if (!token) throw new Error("Not authenticated")
  const res = await fetch(`${getApiBaseUrl()}${path}`, {
    signal,
    headers: { Authorization: `Bearer ${token}` },
  })
  if (!res.ok) throw new Error(await parseError(res))
  return res.json() as Promise<T>
}

export async function apiSend<T>(method: string, path: string, body?: unknown): Promise<T> {
  const token = getToken()
  if (!token) throw new Error("Not authenticated")
  const res = await fetch(`${getApiBaseUrl()}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(body === undefined ? {} : { "Content-Type": "application/json" }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  if (res.status === 204) return undefined as T
  if (!res.ok) throw await readApiError(res)
  return res.json() as Promise<T>
}

export function filenameFromDisposition(header: string | null): string {
  const match = header?.match(/filename="([^"]+)"/)
  return match?.[1] ?? "cpl-export"
}

export async function downloadBlob(path: string, body?: unknown): Promise<void> {
  const token = getToken()
  if (!token) throw new Error("Not authenticated")
  // No body → GET download (e.g. Peta Pemenuhan CPL export).
  const res = await fetch(`${getApiBaseUrl()}${path}`, {
    method: body === undefined ? "GET" : "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  if (!res.ok) throw new Error(await parseError(res))
  const blob = await res.blob()
  const url = URL.createObjectURL(blob)
  const link = document.createElement("a")
  link.href = url
  link.download = filenameFromDisposition(res.headers.get("Content-Disposition"))
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}

export type MappingPreview = { course_code: string | null; counts: { cpl: number; cpl_new: number; cpl_updated: number; cpmk: number; sub_cpmk: number; components: number }; cpls: { code: string; title: string; ambang?: number | null; status: "Baru" | "Diperbarui" }[]; links: { component_id: string; sub_cpmk_code: string; cpmk_code: string; cpl_codes: string[] }[]; warnings: string[]; errors: string[]; courses?: { course_code: string; course_name?: string | null; counts: { cpmk: number; sub_cpmk: number; components: number }; warnings: string[]; errors: string[] }[]; course_count?: number; cpl_new?: number; cpl_updated?: number; cpmk_count?: number; sub_cpmk_count?: number; components_linked?: number }

export async function mappingRequest(path: string, file?: File): Promise<MappingPreview> {
  const token = getToken()
  if (!token) throw new Error("Not authenticated")
  const form = new FormData()
  if (file) form.set("file", file)
  const res = await fetch(`${getApiBaseUrl()}/api/v1/curriculum/mapping${path}`, { method: file ? "POST" : "GET", headers: { Authorization: `Bearer ${token}` }, body: file ? form : undefined })
  if (!res.ok) throw await readApiError(res)
  if (!file && path === "/template") {
    const blob = await res.blob()
    const url = URL.createObjectURL(blob)
    const link = document.createElement("a")
    link.href = url
    link.download = "pemetaan-template.xlsx"
    link.click()
    URL.revokeObjectURL(url)
    return {} as MappingPreview
  }
  return res.json() as Promise<MappingPreview>
}
