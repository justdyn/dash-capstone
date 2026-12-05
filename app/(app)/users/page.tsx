"use client";

import * as React from "react";
import { Plus } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";

import { ConfirmDialog } from "@/components/confirm-dialog";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { UserFormDialog } from "@/components/users/user-form-dialog";
import { UsersTable } from "@/components/users/users-table";
import { useApi } from "@/hooks/use-api";
import { useSession } from "@/hooks/use-session";
import { apiSend } from "@/lib/api";
import type { User } from "@/lib/types";
import { roleLabel } from "@/lib/user-roles";

export default function UsersPage() {
  const { user: me, loading: sessionLoading } = useSession();
  const isAdmin = me?.role === "admin";
  const [revision, setRevision] = React.useState(0);
  const { data, error, loading, retry } = useApi<User[]>(
    isAdmin ? "/api/v1/users" : null,
    revision,
  );

  const [formOpen, setFormOpen] = React.useState(false);
  const [editUser, setEditUser] = React.useState<User | null>(null);
  const [formKey, setFormKey] = React.useState(0);
  const [focusId, setFocusId] = React.useState("user-create");
  const [toggleUser, setToggleUser] = React.useState<User | null>(null);
  const [toggling, setToggling] = React.useState(false);
  const [toggleError, setToggleError] = React.useState<string | null>(null);
  const [notice, setNotice] = React.useState<string | null>(null);

  const openCreate = React.useCallback(() => {
    setEditUser(null);
    setFocusId("user-create");
    setFormKey((k) => k + 1);
    setFormOpen(true);
  }, []);

  const openEdit = React.useCallback((user: User) => {
    setEditUser(user);
    setFocusId(`user-action-${user.id}`);
    setFormKey((k) => k + 1);
    setFormOpen(true);
  }, []);

  const askToggle = React.useCallback((user: User) => {
    setToggleError(null);
    setToggleUser(user);
  }, []);

  async function confirmToggle() {
    if (!toggleUser) return;
    setToggling(true);
    setToggleError(null);
    try {
      const saved = await apiSend<User>(
        "PATCH",
        `/api/v1/users/${toggleUser.id}`,
        {
          is_active: !toggleUser.is_active,
        },
      );
      setNotice(
        `${saved.full_name ?? saved.email} ${saved.is_active ? "diaktifkan kembali" : "dinonaktifkan"}.`,
      );
      setToggleUser(null);
      setRevision((r) => r + 1);
    } catch (err) {
      setToggleError(
        err instanceof Error ? err.message : "Gagal mengubah status.",
      );
    } finally {
      setToggling(false);
    }
  }

  if (!sessionLoading && !isAdmin) {
    return (
      <Alert>
        <AlertTitle>Akses terbatas</AlertTitle>
        <AlertDescription>
          Hanya Admin yang dapat mengelola pengguna.
        </AlertDescription>
      </Alert>
    );
  }

  const users = data ?? [];
  const activeDosen = users.filter(
    (u) => u.role === "dosen" && u.is_active,
  ).length;
  const toggleName = toggleUser
    ? (toggleUser.full_name ?? toggleUser.email)
    : "";
  const deactivating = toggleUser?.is_active ?? true;

  return (
    <div className="@container/main flex flex-col gap-4 md:gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Pengguna</h1>
          <p className="text-sm text-muted-foreground">
            Kelola akun Dosen dan Admin.
            {data ? ` ${activeDosen} dosen aktif.` : ""}
          </p>
        </div>
        {isAdmin && (
          <Button type="button" id="user-create" onClick={openCreate}>
            <Plus data-icon="inline-start" />
            Tambah pengguna
          </Button>
        )}
      </div>

      {notice ? (
        <Alert>
          <AlertDescription>{notice}</AlertDescription>
        </Alert>
      ) : null}

      {error ? (
        <Alert variant="destructive">
          <AlertDescription>
            Gagal memuat pengguna: {error}{" "}
            <Button
              variant="outline"
              size="sm"
              type="button"
              onClick={() => retry()}
            >
              Coba lagi
            </Button>
          </AlertDescription>
        </Alert>
      ) : null}

      <React.Suspense fallback={<Skeleton className="h-40 w-full" />}>
        <UsersTable
          users={users}
          loading={loading || sessionLoading}
          error={Boolean(error)}
          currentUserId={me?.id}
          onEdit={openEdit}
          onToggleActive={askToggle}
        />
      </React.Suspense>

      <UserFormDialog
        open={formOpen}
        user={editUser}
        isSelf={!!editUser && editUser.id === me?.id}
        formKey={formKey}
        returnFocusId={focusId}
        onOpenChange={setFormOpen}
        onSaved={(saved, created) => {
          setFormOpen(false);
          setNotice(
            created
              ? `Akun ${roleLabel(saved.role)} ${saved.full_name ?? saved.email} berhasil dibuat.`
              : `Perubahan untuk ${saved.full_name ?? saved.email} tersimpan.`,
          );
          setRevision((r) => r + 1);
        }}
      />

      <ConfirmDialog
        open={toggleUser != null}
        title={deactivating ? "Nonaktifkan akun?" : "Aktifkan akun?"}
        description={
          deactivating
            ? `${toggleName} tidak akan bisa masuk lagi. Data dan riwayatnya tetap tersimpan, dan akun dapat diaktifkan kembali kapan saja.`
            : `${toggleName} akan dapat masuk kembali dengan kata sandi yang sama.`
        }
        confirmLabel={deactivating ? "Nonaktifkan" : "Aktifkan"}
        pending={toggling}
        error={toggleError}
        returnFocusId={toggleUser ? `user-action-${toggleUser.id}` : undefined}
        onOpenChange={(open) => {
          if (!open && !toggling) setToggleUser(null);
        }}
        onConfirm={() => void confirmToggle()}
      />
    </div>
  );
}
