"use client";

import * as React from "react";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { ApiError, apiSend } from "@/lib/api";
import type { User, UserAdminCreate, UserRole, UserUpdate } from "@/lib/types";
import {
  ASSIGNABLE_ROLES,
  roleLabel,
  validateUserForm,
} from "@/lib/user-roles";

function UserForm({
  user,
  isSelf,
  onSaved,
}: {
  user: User | null;
  isSelf: boolean;
  onSaved: (user: User, created: boolean) => void;
}) {
  const mode = user ? "edit" : "create";
  const [fullName, setFullName] = React.useState(user?.full_name ?? "");
  const [email, setEmail] = React.useState(user?.email ?? "");
  const [role, setRole] = React.useState<UserRole>(
    (user?.role as UserRole) ?? "dosen",
  );
  const [password, setPassword] = React.useState("");
  const [fieldErrors, setFieldErrors] = React.useState<Record<string, string>>(
    {},
  );
  const [error, setError] = React.useState<string | null>(null);
  const [pending, setPending] = React.useState(false);
  const roleOptions = ASSIGNABLE_ROLES.includes(role)
    ? ASSIGNABLE_ROLES
    : [...ASSIGNABLE_ROLES, role];

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const errors = validateUserForm(
      { email, full_name: fullName, password },
      mode,
    );
    setFieldErrors(errors);
    setError(null);
    if (Object.keys(errors).length) return;

    setPending(true);
    try {
      if (user) {
        const body: UserUpdate = {};
        if (fullName.trim() !== (user.full_name ?? ""))
          body.full_name = fullName.trim();
        if (email.trim().toLowerCase() !== user.email)
          body.email = email.trim();
        if (role !== user.role) body.role = role;
        if (password) body.password = password;
        const saved = await apiSend<User>(
          "PATCH",
          `/api/v1/users/${user.id}`,
          body,
        );
        onSaved(saved, false);
      } else {
        const body: UserAdminCreate = {
          email: email.trim(),
          full_name: fullName.trim(),
          password,
          role,
        };
        const saved = await apiSend<User>("POST", "/api/v1/users", body);
        onSaved(saved, true);
      }
    } catch (err) {
      if (err instanceof ApiError) {
        setFieldErrors(err.fields);
        setError(err.message);
      } else {
        setError(err instanceof Error ? err.message : "Gagal menyimpan.");
      }
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate>
      <DialogHeader>
        <DialogTitle>{user ? "Ubah pengguna" : "Tambah pengguna"}</DialogTitle>
        <DialogDescription>
          {user
            ? "Perubahan peran berlaku saat pengguna memuat ulang halaman."
            : "Akun langsung aktif. Sampaikan kata sandi awal kepada pemilik akun."}
        </DialogDescription>
      </DialogHeader>
      <FieldGroup className="my-4">
        <Field data-invalid={!!fieldErrors.full_name || undefined}>
          <FieldLabel htmlFor="user-full-name">Nama lengkap</FieldLabel>
          <Input
            id="user-full-name"
            value={fullName}
            autoComplete="off"
            placeholder="cth. Dr. Siti Aminah, M.Kom."
            onChange={(e) => setFullName(e.target.value)}
            aria-invalid={!!fieldErrors.full_name || undefined}
          />
          <FieldError>{fieldErrors.full_name}</FieldError>
        </Field>
        <Field data-invalid={!!fieldErrors.email || undefined}>
          <FieldLabel htmlFor="user-email">Email (identitas login)</FieldLabel>
          <Input
            id="user-email"
            type="email"
            value={email}
            autoComplete="off"
            placeholder="nama@kampus.ac.id"
            onChange={(e) => setEmail(e.target.value)}
            aria-invalid={!!fieldErrors.email || undefined}
          />
          <FieldError>{fieldErrors.email}</FieldError>
        </Field>
        <Field>
          <FieldLabel htmlFor="user-role">Peran</FieldLabel>
          <Select
            value={role}
            onValueChange={(v) => setRole(v as UserRole)}
            disabled={isSelf}
          >
            <SelectTrigger id="user-role" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {roleOptions.map((r) => (
                <SelectItem key={r} value={r}>
                  {roleLabel(r)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <FieldDescription>
            {isSelf
              ? "Anda tidak dapat mengubah peran akun sendiri."
              : "Dosen hanya dapat melihat dasbor; Admin dapat mengelola data dan pengguna."}
          </FieldDescription>
        </Field>
        <Field data-invalid={!!fieldErrors.password || undefined}>
          <FieldLabel htmlFor="user-password">
            {user ? "Kata sandi baru" : "Kata sandi awal"}
          </FieldLabel>
          <Input
            id="user-password"
            type="password"
            value={password}
            autoComplete="new-password"
            onChange={(e) => setPassword(e.target.value)}
            aria-invalid={!!fieldErrors.password || undefined}
          />
          <FieldDescription>
            {user ? "Kosongkan bila tidak diubah. " : ""}Minimal 8 karakter.
          </FieldDescription>
          <FieldError>{fieldErrors.password}</FieldError>
        </Field>
        {error ? (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        ) : null}
      </FieldGroup>
      <DialogFooter>
        <Button type="submit" disabled={pending}>
          {pending ? <Spinner data-icon="inline-start" /> : null}
          {user ? "Simpan" : "Tambah"}
        </Button>
      </DialogFooter>
    </form>
  );
}

export function UserFormDialog({
  open,
  user,
  isSelf,
  formKey,
  returnFocusId,
  onOpenChange,
  onSaved,
}: {
  open: boolean;
  user: User | null;
  isSelf: boolean;
  formKey: number;
  returnFocusId: string;
  onOpenChange: (open: boolean) => void;
  onSaved: (user: User, created: boolean) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="sm:max-w-lg"
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          document.getElementById(returnFocusId)?.focus();
        }}
      >
        <UserForm key={formKey} user={user} isSelf={isSelf} onSaved={onSaved} />
      </DialogContent>
    </Dialog>
  );
}
