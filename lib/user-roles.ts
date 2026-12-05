import { normalizeSearch } from "./filter-values.ts";
import type { User, UserRole } from "./types.ts";

/** Peran yang bisa ditetapkan Admin (US-03). "viewer" hanya akun lama. */
export const ASSIGNABLE_ROLES: UserRole[] = ["dosen", "admin"];

const LABELS: Record<string, string> = {
  admin: "Admin",
  dosen: "Dosen",
  viewer: "Peninjau",
};

export function roleLabel(role: string): string {
  return LABELS[role] ?? role;
}

export type UserStatusFilter = "all" | "active" | "inactive";

export function filterUsers(
  users: User[],
  query: string,
  role: string | string[],
  status: UserStatusFilter,
): User[] {
  const q = normalizeSearch(query).toLowerCase();
  const roles = typeof role === "string" ? (role === "all" ? [] : [role]) : role;
  return users.filter((user) => {
    if (roles.length && !roles.includes(user.role)) return false;
    if (status === "active" && !user.is_active) return false;
    if (status === "inactive" && user.is_active) return false;
    if (!q) return true;
    return (
      user.email.toLowerCase().includes(q) ||
      (user.full_name ?? "").toLowerCase().includes(q)
    );
  });
}

/** Validasi sisi klien; server tetap memvalidasi ulang. */
export function validateUserForm(
  values: { email: string; full_name: string; password: string },
  mode: "create" | "edit",
): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!values.full_name.trim()) errors.full_name = "Nama wajib diisi.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email.trim()))
    errors.email = "Masukkan email yang valid.";
  if (mode === "create" || values.password) {
    if (values.password.length < 8)
      errors.password = "Kata sandi minimal 8 karakter.";
  }
  return errors;
}
