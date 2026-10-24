import type {
  CourseCplSummary,
  ImportBatch,
  ImportComponentPreview,
  ImportErrorItem,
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

export async function previewSimkur(
  token: string,
  file: File
): Promise<ImportComponentPreview[]> {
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
  const data = (await res.json()) as { components: ImportComponentPreview[] }
  return data.components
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
): Promise<ImportBatch> {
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
  if (!res.ok) throw new Error(await parseError(res))
  return res.json() as Promise<T>
}

export function filenameFromDisposition(header: string | null): string {
  const match = header?.match(/filename="([^"]+)"/)
  return match?.[1] ?? "cpl-export"
}

export async function downloadBlob(path: string, body: unknown): Promise<void> {
  const token = getToken()
  if (!token) throw new Error("Not authenticated")
  const res = await fetch(`${getApiBaseUrl()}${path}`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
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
