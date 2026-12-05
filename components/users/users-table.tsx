"use client";

import { useMemo } from "react";

import { DataTable } from "@/components/data-table/data-table";
import { normalizeSearch, splitFilterValues } from "@/lib/filter-values";
import { SearchFilterBar } from "@/components/filters/search-filter-bar";
import { userColumns } from "@/components/users/users-columns";
import { useFilters } from "@/hooks/use-filters";
import type { User } from "@/lib/types";
import { filterUsers, roleLabel } from "@/lib/user-roles";

const INITIAL_SORTING = [{ id: "created_at", desc: true }];
const ROLE_FILTERS = ["dosen", "admin", "viewer"];

export function UsersTable({
  users,
  loading,
  error,
  currentUserId,
  onEdit,
  onToggleActive,
}: {
  users: User[];
  loading: boolean;
  error: boolean;
  currentUserId: string | undefined;
  onEdit: (user: User) => void;
  onToggleActive: (user: User) => void;
}) {
  const { params, setFilters } = useFilters();
  const search = normalizeSearch(params.get("q") ?? "");
  const roles = splitFilterValues(params.get("role")).filter((role) => ROLE_FILTERS.includes(role)).toSorted();
  const statusParam = params.get("status");
  const status = statusParam === "active" || statusParam === "inactive" ? statusParam : "";
  const columns = useMemo(
    () => userColumns(currentUserId, onEdit, onToggleActive),
    [currentUserId, onEdit, onToggleActive],
  );
  const filtered = filterUsers(users, search, roles, status || "all");
  const hasFilters = search !== "" || roles.length > 0 || status !== "";

  return (
    <DataTable
      data={filtered}
      columns={columns}
      getRowId={(row) => row.id}
      loading={loading}
      emptyLabel={hasFilters || error ? "" : "Belum ada pengguna."}
      initialSorting={INITIAL_SORTING}
      rowsPerPageId="users-rows-per-page"
      toolbar={({ setPageIndex }) => {
        const apply = (values: Record<string, string>) => {
          setFilters(values);
          setPageIndex(0);
        };
        return (
          <SearchFilterBar
            search={{ value: search, onChange: (value) => apply({ q: value }), placeholder: "Cari nama atau email…", ariaLabel: "Cari nama atau email" }}
            filters={[
              { id: "role", label: "Peran", type: "multi", value: roles, defaultValue: [],
                options: ROLE_FILTERS.filter((role) => role !== "viewer" || roles.includes(role) || users.some((user) => user.role === role))
                  .map((role) => ({ value: role, label: roleLabel(role) })),
              },
              { id: "status", label: "Status", type: "select", value: status, defaultValue: "", options: [
                { value: "", label: "Semua status" },
                { value: "active", label: "Aktif" },
                { value: "inactive", label: "Nonaktif" },
              ] },
            ]}
            onFiltersChange={(values) => apply({ role: Array.isArray(values.role) ? values.role.join(",") : "", status: String(values.status) })}
            onResetAll={() => apply({ q: "", role: "", status: "" })}
            pending={loading}
            resultCount={loading || error ? undefined : { shown: filtered.length, total: users.length, noun: "pengguna" }}
          />
        );
      }}
    />
  );
}
