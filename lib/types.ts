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
