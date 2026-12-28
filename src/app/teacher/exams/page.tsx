import Link from "next/link";
import { asc } from "drizzle-orm";
import { db } from "@/db";
import { categories } from "@/db/schema";
import { deleteExamAction, setExamStatusAction } from "@/app/actions/teacher";
import { ExamForm } from "@/components/exam-form";
import { ConfirmButton } from "@/components/confirm-button";
import { Badge, DataTable, ExamStatusBadge, PageHeader, SectionCard, formatDateTime } from "@/components/ui";
import { getTeacherExamRows } from "@/lib/data";
import { requireRole } from "@/lib/auth";

export const dynamic = "force-dynamic";
export const metadata = { title: "My exams" };

export default async function TeacherExamsPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const user = await requireRole(["teacher", "admin"], "/teacher/exams");
  const [{ error }, categoryRows, examRows] = await Promise.all([
    searchParams,
    db.select().from(categories).orderBy(asc(categories.name)),
    getTeacherExamRows(user.role === "teacher" ? user.id : undefined),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Exam management"
        title="My exams"
        subtitle="Compose exams, control the availability window, publish them to students and track participation."
        actions={<Link href="/teacher/questions" className="btn btn-ghost">Question bank</Link>}
      />

      {error && (
        <p
          className="animate-pop rounded-xl border px-4 py-3 text-sm"
          style={{
            color: "var(--danger)",
            borderColor: "color-mix(in oklab, var(--danger), transparent 60%)",
            background: "color-mix(in oklab, var(--danger), transparent 90%)",
          }}
        >
          {error}
        </p>
      )}

      <details className="card p-5" open={examRows.length === 0}>
        <summary className="cursor-pointer list-none">
          <span className="font-display text-base font-semibold">➕ Create a new exam</span>
          <span className="ml-2 text-xs text-muted">duration, pass mark, attempt limit and schedule window</span>
        </summary>
        <div className="mt-5">
          <ExamForm categories={categoryRows} />
        </div>
      </details>

      <SectionCard title="Exam catalogue" subtitle={`${examRows.length} exam(s) in your workspace`}>
        {examRows.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted">No exams yet — create one above.</p>
        ) : (
          <DataTable headers={["Exam", "Status", "Schedule", "Questions", "Points", "Attempts", "Actions"]}>
            {examRows.map((row) => (
              <tr key={row.exam.id} className="align-middle transition hover:bg-[var(--surface-2)]">
                <td className="px-4 py-3">
                  <Link href={`/teacher/exams/${row.exam.id}`} className="font-medium hover:text-brand">
                    {row.exam.title}
                  </Link>
                  <p className="text-xs text-muted">{row.categoryName ?? "General"}</p>
                </td>
                <td className="px-4 py-3"><ExamStatusBadge status={row.exam.status} /></td>
                <td className="px-4 py-3 text-xs text-muted">
                  <p>{formatDateTime(row.exam.scheduledStart)}</p>
                  <p>→ {formatDateTime(row.exam.scheduledEnd)}</p>
                </td>
                <td className="px-4 py-3">{row.questionCount}</td>
                <td className="px-4 py-3">{row.totalPoints}</td>
                <td className="px-4 py-3">
                  {row.attemptCount}
                  <span className="ml-2 text-xs text-muted">({row.exam.maxAttempts}/student)</span>
                </td>
                <td className="px-4 py-3">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {row.exam.status !== "published" && (
                      <form action={setExamStatusAction}>
                        <input type="hidden" name="examId" value={row.exam.id} />
                        <input type="hidden" name="status" value="published" />
                        <button type="submit" className="btn btn-ghost !px-2.5 !py-1.5 !text-xs">
                          Publish
                        </button>
                      </form>
                    )}
                    {row.exam.status === "published" && (
                      <form action={setExamStatusAction}>
                        <input type="hidden" name="examId" value={row.exam.id} />
                        <input type="hidden" name="status" value="closed" />
                        <button type="submit" className="btn btn-ghost !px-2.5 !py-1.5 !text-xs">
                          Close
                        </button>
                      </form>
                    )}
                    {row.exam.status === "closed" && (
                      <form action={setExamStatusAction}>
                        <input type="hidden" name="examId" value={row.exam.id} />
                        <input type="hidden" name="status" value="draft" />
                        <button type="submit" className="btn btn-ghost !px-2.5 !py-1.5 !text-xs">
                          Re-open as draft
                        </button>
                      </form>
                    )}
                    <form action={deleteExamAction}>
                      <input type="hidden" name="examId" value={row.exam.id} />
                      <ConfirmButton
                        message={`Delete “${row.exam.title}” and all related attempts?`}
                        className="btn btn-danger !px-2.5 !py-1.5 !text-xs"
                      >
                        Delete
                      </ConfirmButton>
                    </form>
                  </div>
                </td>
              </tr>
            ))}
          </DataTable>
        )}
      </SectionCard>

      <SectionCard title="Status meanings" subtitle="How each state affects student visibility">
        <div className="grid gap-3 sm:grid-cols-3">
          {[
            { badge: <Badge label="draft" tone="draft" />, text: "Only teachers can see it. Add questions, then publish." },
            { badge: <Badge label="published" tone="published" />, text: "Students can attempt it while the schedule window is open." },
            { badge: <Badge label="closed" tone="closed" />, text: "Attempts are blocked; results and analytics stay available." },
          ].map((item, index) => (
            <div key={index} className="rounded-xl border border-line bg-[var(--surface-2)] p-4">
              {item.badge}
              <p className="mt-2 text-sm text-muted">{item.text}</p>
            </div>
          ))}
        </div>
      </SectionCard>
    </div>
  );
}
