import { describe, it } from "node:test";
import assert from "node:assert";
import { filterUsers, roleLabel, validateUserForm } from "./user-roles.ts";
import type { User } from "./types.ts";

const u = (
  email: string,
  role: string,
  is_active = true,
  full_name: string | null = null,
): User => ({
  id: email,
  email,
  full_name,
  role,
  is_active,
  created_at: "2026-12-01T00:00:00Z",
});

const users = [
  u("siti@kampus.ac.id", "dosen", true, "Siti Aminah"),
  u("andi@kampus.ac.id", "dosen", false, "Andi"),
  u("admin@kampus.ac.id", "admin"),
];

describe("user-roles", () => {
  it("labels", () => {
    assert.strictEqual(roleLabel("dosen"), "Dosen");
    assert.strictEqual(roleLabel("viewer"), "Peninjau");
    assert.strictEqual(roleLabel("lain"), "lain");
  });

  it("filters by query, role, status", () => {
    assert.strictEqual(filterUsers(users, "", "all", "all").length, 3);
    assert.deepStrictEqual(
      filterUsers(users, "", "dosen", "active").map((x) => x.email),
      ["siti@kampus.ac.id"],
    );
    assert.deepStrictEqual(
      filterUsers(users, "AMINAH", "all", "all").map((x) => x.email),
      ["siti@kampus.ac.id"],
    );
    assert.strictEqual(filterUsers(users, "", "all", "inactive").length, 1);
  });

  it("combines multiple roles with status and normalized search", () => {
    assert.deepEqual(filterUsers(users, "", ["dosen", "admin"], "active").map((user) => user.email),
      ["siti@kampus.ac.id", "admin@kampus.ac.id"]);
    assert.deepEqual(filterUsers(users, "  Siti   Aminah ", ["admin", "dosen"], "active").map((user) => user.email),
      ["siti@kampus.ac.id"]);
    assert.equal(filterUsers(users, "", [], "all").length, 3);
  });

  it("validates form", () => {
    const ok = { email: "a@b.id", full_name: "A", password: "password1" };
    assert.deepStrictEqual(validateUserForm(ok, "create"), {});
    assert.ok(validateUserForm({ ...ok, password: "" }, "create").password);
    assert.deepStrictEqual(
      validateUserForm({ ...ok, password: "" }, "edit"),
      {},
    );
    assert.ok(validateUserForm({ ...ok, email: "salah" }, "edit").email);
    assert.ok(validateUserForm({ ...ok, full_name: " " }, "edit").full_name);
  });
});
