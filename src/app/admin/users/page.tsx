import Link from "next/link";
import { asc, count, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { attempts, users } from "@/db/schema";
import { deleteUserAction, updateUserAction } from "@/app/actions/admin";
import { ConfirmButton } from "@/components/confirm-button";
import { CreateUserForm } from "@/components/admin-forms";
import { Avatar, Badge, DataTable, PageHeader, SectionCard, StatCard, formatDate } from "@/components/ui";
import { requireRole } from "@/lib/auth";

export const dynamic = "force-dynamic";
export const metadata = { title: "Users & roles" };

const roleTone: Record<string, string> = { admin: "brand", teacher: "accent", student: "success" };

export default async function AdminUsersPage() {
  const current = await requireRole(["admin"], "/admin/users");

  const [rows, attemptStats] = await Promise.all([
    db.select().from(users).orderBy(asc(users.role), asc(users.name)),
    db
      .select({ studentId: attempts.studentId, total: count(), best: sql<number>`coalesce(max(${attempts.percentage}), 0)` })
      .from(attempts)
      .groupBy(attempts.studentId),
  ]);

  const statsByUser = new Map(attemptStats.map((row) => [row.studentId, row]));
  const counts = {
    all: rows.length,
    students: rows.filter((row) => row.role === "student").length,
    teachers: rows.filter((row) => row.role === "teacher").length,
    admins: rows.filter((row) => row.role === "admin").length,
    inactive: rows.filter((row) => !row.isActive).length,
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Access control"
        title="Users & roles"
        subtitle="Create accounts, change roles, deactivate access and reset passwords."
        actions={<Link href="/admin" className="btn btn-ghost">← Overview</Link>}
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <StatCard label="Total users" value={counts.all} icon="👥" />
        <StatCard label="Students" value={counts.students} icon="🎯" tone="success" />
        <StatCard label="Teachers" value={counts.teachers} icon="📐" tone="accent" />
        <StatCard label="Admins" value={counts.admins} icon="🛠️" tone="warn" />
        <StatCard label="Deactivated" value={counts.inactive} icon="🚫" tone="danger" />
      </div>

      <details className="card p-5">
        <summary className="cursor-pointer list-none">
          <span className="font-display text-base font-semibold">➕ Provision a new account</span>
          <span className="ml-2 text-xs text-muted">passwords are hashed with scrypt before storage</span>
        </summary>
        <div className="mt-5">
          <CreateUserForm />
        </div>
      </details>

      <SectionCard title="Directory" subtitle={`${counts.all} accounts · expand a row to manage it`}>
        <DataTable headers={["User", "Role", "Status", "Attempts", "Joined", "Manage"]}>
          {rows.map((row) => {
            const stats = statsByUser.get(row.id);
            return (
              <tr key={row.id} className="align-middle transition hover:bg-[var(--surface-2)]">
                <td className="px-4 py-3">
                  <div className="flex items-center gap-3">
                    <Avatar name={row.name} size={32} />
                    <div>
                      <p className="font-medium">{row.name}</p>
                      <p className="text-xs text-muted">{row.email}</p>
                      {row.rollNumber && <p className="text-[0.68rem] text-muted">{row.rollNumber}</p>}
                    </div>
                  </div>
                </td>
                <td className="px-4 py-3">
                  <Badge label={row.role} tone={roleTone[row.role] ?? "brand"} />
                </td>
                <td className="px-4 py-3">
                  <Badge label={row.isActive ? "Active" : "Deactivated"} tone={row.isActive ? "passed" : "failed"} />
                </td>
                <td className="px-4 py-3">
                  {stats ? (
                    <>
                      {Number(stats.total)}
                      <span className="ml-1 text-xs text-muted">· best {Number(stats.best)}%</span>
                    </>
                  ) : (
                    <span className="text-muted">—</span>
                  )}
                </td>
                <td className="px-4 py-3 text-xs text-muted">{formatDate(row.createdAt)}</td>
                <td className="px-4 py-3">
                  <details>
                    <summary className="cursor-pointer text-xs font-semibold text-brand">Manage</summary>
                    <div className="mt-3 w-72 space-y-3 rounded-xl border border-line bg-[var(--surface-2)] p-3.5">
                      <form action={updateUserAction} className="flex items-end gap-2">
                        <input type="hidden" name="userId" value={row.id} />
                        <input type="hidden" name="intent" value="set-role" />
                        <div className="flex-1">
                          <label className="label" htmlFor={`role-${row.id}`}>Role</label>
                          <select id={`role-${row.id}`} name="role" className="field" defaultValue={row.role}>
                            <option value="student">Student</option>
                            <option value="teacher">Teacher</option>
                            <option value="admin">Administrator</option>
                          </select>
                        </div>
                        <button type="submit" className="btn btn-ghost !px-3 !py-1.5 !text-xs">Set</button>
                      </form>

                      <form action={updateUserAction}>
                        <input type="hidden" name="userId" value={row.id} />
                        <input type="hidden" name="intent" value="toggle-active" />
                        <button type="submit" className="btn btn-ghost w-full !py-1.5 !text-xs">
                          {row.isActive ? "Deactivate account" : "Reactivate account"}
                        </button>
                      </form>

                      <form action={updateUserAction} className="space-y-2">
                        <input type="hidden" name="userId" value={row.id} />
                        <input type="hidden" name="intent" value="reset-password" />
                        <label className="label" htmlFor={`pw-${row.id}`}>Reset password</label>
                        <div className="flex items-end gap-2">
                          <input
                            id={`pw-${row.id}`}
                            name="password"
                            type="text"
                            placeholder="New temporary password"
                            className="field !py-1.5 !text-xs"
                          />
                          <button type="submit" className="btn btn-ghost !px-3 !py-1.5 !text-xs">Apply</button>
                        </div>
                      </form>

                      {row.id !== current.id && (
                        <form action={deleteUserAction}>
                          <input type="hidden" name="userId" value={row.id} />
                          <ConfirmButton
                            message={`Delete ${row.name}? Their attempts and answers will be removed.`}
                            className="btn btn-danger w-full !py-1.5 !text-xs"
                          >
                            Delete user
                          </ConfirmButton>
                        </form>
                      )}
                    </div>
                  </details>
                </td>
              </tr>
            );
          })}
        </DataTable>
      </SectionCard>
    </div>
  );
}
