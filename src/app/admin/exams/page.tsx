import Link from "next/link";
import { asc } from "drizzle-orm";
import { db } from "@/db";
import { categories } from "@/db/schema";
import { setExamStatusAction } from "@/app/actions/teacher";
import { Badge, DataTable, ExamStatusBadge, PageHeader, SectionCard, StatCard, formatDateTime } from "@/components/ui";
import { getExamPerformance, getTeacherExamRows } from "@/lib/data";
import { requireRole } from "@/lib/auth";

export const dynamic = "force-dynamic";
export const metadata = { title: "All exams" };

export default async function AdminExamsPage() {
  await requireRole(["admin"], "/admin/exams");
  const [examRows, performance, categoryRows] = await Promise.all([
    getTeacherExamRows(),
    getExamPerformance(),
    db.select().from(categories).orderBy(asc(categories.name)),
  ]);

  const performanceMap = new Map(performance.map((row) => [row.examId, row]));
  const totals = {
    all: examRows.length,
    published: examRows.filter((row) => row.exam.status === "published").length,
    draft: examRows.filter((row) => row.exam.status === "draft").length,
    closed: examRows.filter((row) => row.exam.status === "closed").length,
    attempts: examRows.reduce((sum, row) => sum + row.attemptCount, 0),
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Examination catalogue"
        title="All exams"
        subtitle="Platform-wide exam oversight. Open any exam to edit its configuration, questions and schedule."
        actions={
          <>
            <Link href="/teacher/exams" className="btn btn-ghost">Exam authoring</Link>
            <Link href="/admin/questions" className="btn btn-primary">Question bank</Link>
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <StatCard label="Total exams" value={totals.all} icon="🗂️" />
        <StatCard label="Published" value={totals.published} icon="🚀" tone="success" />
        <StatCard label="Drafts" value={totals.draft} icon="✏️" tone="warn" />
        <StatCard label="Closed" value={totals.closed} icon="🔒" tone="danger" />
        <StatCard label="Attempts" value={totals.attempts} icon="📝" tone="accent" />
      </div>

      <SectionCard title="Exam register" subtitle="Configuration, participation and performance">
        <DataTable headers={["Exam", "Owner", "Status", "Window", "Items", "Attempts", "Avg", "Pass rate", "Actions"]}>
          {examRows.map((row) => {
            const perf = performanceMap.get(row.exam.id);
            return (
              <tr key={row.exam.id} className="align-middle transition hover:bg-[var(--surface-2)]">
                <td className="px-4 py-3">
                  <Link href={`/teacher/exams/${row.exam.id}`} className="font-medium hover:text-brand">
                    {row.exam.title}
                  </Link>
                  <p className="text-xs text-muted">{row.categoryName ?? "General"}</p>
                </td>
                <td className="px-4 py-3 text-muted">{row.ownerName ?? "—"}</td>
                <td className="px-4 py-3"><ExamStatusBadge status={row.exam.status} /></td>
                <td className="px-4 py-3 text-xs text-muted">
                  <p>{formatDateTime(row.exam.scheduledStart)}</p>
                  <p>→ {formatDateTime(row.exam.scheduledEnd)}</p>
                </td>
                <td className="px-4 py-3">
                  {row.questionCount}
                  <span className="ml-1 text-xs text-muted">({row.totalPoints} pts)</span>
                </td>
                <td className="px-4 py-3">{row.attemptCount}</td>
                <td className="px-4 py-3">{perf ? `${perf.avgPercentage}%` : "—"}</td>
                <td className="px-4 py-3">
                  {perf && perf.attemptsTotal > 0 ? (
                    <Badge label={`${perf.passRate}%`} tone={perf.passRate >= 50 ? "passed" : "failed"} />
                  ) : (
                    <span className="text-muted">—</span>
                  )}
                </td>
                <td className="px-4 py-3">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Link href={`/teacher/exams/${row.exam.id}`} className="btn btn-ghost !px-2.5 !py-1.5 !text-xs">
                      Edit
                    </Link>
                    {row.exam.status !== "published" ? (
                      <form action={setExamStatusAction}>
                        <input type="hidden" name="examId" value={row.exam.id} />
                        <input type="hidden" name="status" value="published" />
                        <button type="submit" className="btn btn-primary !px-2.5 !py-1.5 !text-xs">
                          Publish
                        </button>
                      </form>
                    ) : (
                      <form action={setExamStatusAction}>
                        <input type="hidden" name="examId" value={row.exam.id} />
                        <input type="hidden" name="status" value="closed" />
                        <button type="submit" className="btn btn-ghost !px-2.5 !py-1.5 !text-xs">
                          Close
                        </button>
                      </form>
                    )}
                  </div>
                </td>
              </tr>
            );
          })}
        </DataTable>
      </SectionCard>

      <SectionCard title="Category coverage" subtitle="Exams grouped by subject area">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {categoryRows.map((category) => {
            const related = examRows.filter((row) => row.exam.categoryId === category.id);
            return (
              <div key={category.id} className="rounded-xl border border-line bg-[var(--surface-2)] p-4">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-semibold">{category.name}</p>
                  <span className="chip">{related.length} exam(s)</span>
                </div>
                <ul className="mt-2 space-y-1 text-xs text-muted">
                  {related.length === 0 ? (
                    <li>No exams in this category yet.</li>
                  ) : (
                    related.slice(0, 4).map((row) => (
                      <li key={row.exam.id} className="truncate">
                        {row.exam.title} · {row.exam.status}
                      </li>
                    ))
                  )}
                </ul>
              </div>
            );
          })}
        </div>
      </SectionCard>
    </div>
  );
}
