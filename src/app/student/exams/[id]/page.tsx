import Link from "next/link";
import { notFound } from "next/navigation";
import { and, asc, count, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { attempts, categories, examQuestions, exams, questions } from "@/db/schema";
import { startAttemptAction } from "@/app/actions/student";
import { Badge, DataTable, PageHeader, Progress, SectionCard, formatDateTime } from "@/components/ui";
import { questionTypeLabel } from "@/lib/grading";
import { examWindow } from "@/lib/data";
import { requireRole } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function ExamDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const user = await requireRole(["student"], "/student/exams");
  const [{ id }, { error }] = await Promise.all([params, searchParams]);
  const examId = Number(id);
  if (!Number.isFinite(examId)) notFound();

  const [row] = await db
    .select({ exam: exams, categoryName: categories.name, categoryColor: categories.color })
    .from(exams)
    .leftJoin(categories, eq(exams.categoryId, categories.id))
    .where(eq(exams.id, examId))
    .limit(1);
  if (!row) notFound();

  const [typeBreakdown, myAttempts, attemptCount] = await Promise.all([
    db
      .select({ type: questions.type, total: count(), points: sql<number>`coalesce(sum(${examQuestions.points}), 0)` })
      .from(examQuestions)
      .innerJoin(questions, eq(examQuestions.questionId, questions.id))
      .where(eq(examQuestions.examId, examId))
      .groupBy(questions.type),
    db
      .select()
      .from(attempts)
      .where(and(eq(attempts.examId, examId), eq(attempts.studentId, user.id)))
      .orderBy(asc(attempts.attemptNumber)),
    db.select({ value: count() }).from(examQuestions).where(eq(examQuestions.examId, examId)),
  ]);

  const totalPoints = typeBreakdown.reduce((sum, item) => sum + Number(item.points), 0);
  const questionCount = Number(attemptCount[0]?.value ?? 0);
  const inWindow = examWindow(row.exam);
  const attemptsUsed = myAttempts.length;
  const canStart =
    row.exam.status === "published" && inWindow && attemptsUsed < row.exam.maxAttempts;
  const resumeAttempt = myAttempts.find((attempt) => attempt.status === "in_progress");

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Exam briefing"
        title={row.exam.title}
        subtitle={row.exam.description ?? undefined}
        actions={
          <>
            <Link href="/student/exams" className="btn btn-ghost">← All exams</Link>
            {resumeAttempt ? (
              <Link href={`/student/attempt/${resumeAttempt.id}`} className="btn btn-primary">
                Resume attempt #{resumeAttempt.attemptNumber}
              </Link>
            ) : canStart ? (
              <form action={startAttemptAction}>
                <input type="hidden" name="examId" value={row.exam.id} />
                <button type="submit" className="btn btn-primary">
                  Start attempt #{attemptsUsed + 1} →
                </button>
              </form>
            ) : null}
          </>
        }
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

      <div className="grid gap-4 xl:grid-cols-[1.6fr_1fr]">
        <SectionCard title="Exam specification" subtitle="Configuration applied to every attempt">
          <dl className="grid gap-3 sm:grid-cols-3">
            {[
              ["Subject area", row.categoryName ?? "General", "🧩"],
              ["Duration", `${row.exam.durationMinutes} minutes`, "⏱️"],
              ["Questions", `${questionCount} items`, "❓"],
              ["Total points", `${totalPoints} pts`, "🧮"],
              ["Passing score", `${row.exam.passingScore}%`, "🎯"],
              ["Attempt limit", `${row.exam.maxAttempts}`, "🔁"],
              ["Opens", row.exam.scheduledStart ? formatDateTime(row.exam.scheduledStart) : "Immediately", "🗓️"],
              ["Closes", row.exam.scheduledEnd ? formatDateTime(row.exam.scheduledEnd) : "No end date", "⌛"],
              ["Question order", row.exam.shuffleQuestions ? "Shuffled per attempt" : "Fixed sequence", "🔀"],
            ].map(([label, value, icon]) => (
              <div key={label} className="rounded-xl border border-line bg-[var(--surface-2)] p-3.5">
                <dt className="flex items-center gap-2 text-[0.65rem] font-bold uppercase tracking-[0.14em] text-muted">
                  <span aria-hidden>{icon}</span>
                  {label}
                </dt>
                <dd className="mt-1.5 text-sm font-semibold">{value}</dd>
              </div>
            ))}
          </dl>

          <div className="mt-5 rounded-xl border border-line bg-[var(--surface)] p-4">
            <p className="text-[0.68rem] font-bold uppercase tracking-[0.16em] text-muted">Question composition</p>
            <ul className="mt-3 space-y-2.5">
              {typeBreakdown.length === 0 ? (
                <li className="text-sm text-muted">No questions have been attached to this exam yet.</li>
              ) : (
                typeBreakdown.map((item) => {
                  const share = questionCount > 0 ? (Number(item.total) / questionCount) * 100 : 0;
                  return (
                    <li key={item.type}>
                      <div className="flex items-center justify-between text-sm">
                        <span>{questionTypeLabel(item.type)}</span>
                        <span className="text-muted">
                          {Number(item.total)} × · {Number(item.points)} pts
                        </span>
                      </div>
                      <div className="mt-1.5">
                        <Progress value={share} />
                      </div>
                    </li>
                  );
                })
              )}
            </ul>
          </div>
        </SectionCard>

        <div className="space-y-4">
          <SectionCard title="Attempt status" subtitle="Your personal availability for this exam">
            <div className="flex flex-wrap items-center gap-2">
              <Badge label={row.exam.status} tone={row.exam.status} />
              <Badge label={inWindow ? "In window" : "Outside window"} tone={inWindow ? "passed" : "failed"} />
              <Badge label={`${attemptsUsed}/${row.exam.maxAttempts} used`} tone="submitted" />
            </div>
            <p className="mt-4 text-sm text-muted">
              {canStart
                ? "You are clear to begin. Once started the countdown cannot be paused — the attempt is submitted automatically when time expires."
                : resumeAttempt
                  ? "You have an attempt in progress. Resume it to continue before the deadline."
                  : row.exam.status !== "published"
                    ? "This exam has not been published yet."
                    : !inWindow
                      ? "This exam is outside its scheduled availability window."
                      : "You have already used all attempts allowed for this exam."}
            </p>
            <ul className="mt-4 space-y-2 text-sm text-muted">
              {[
                "Answers autosave as you type — refreshing will not lose progress.",
                "Objective answers are graded instantly on submission.",
                "Essay responses are reviewed by your teacher before final results.",
                `A certificate is issued automatically at ${row.exam.passingScore}% or above.`,
              ].map((item) => (
                <li key={item} className="flex items-start gap-2">
                  <span className="mt-0.5 text-brand">✓</span>
                  {item}
                </li>
              ))}
            </ul>
          </SectionCard>

          {myAttempts.length > 0 && (
            <SectionCard title="Your attempts" subtitle="Scores and review links">
              <DataTable headers={["#", "Status", "Score", "Submitted"]}>
                {myAttempts.map((attempt) => (
                  <tr key={attempt.id}>
                    <td className="px-4 py-3 font-semibold">#{attempt.attemptNumber}</td>
                    <td className="px-4 py-3">
                      <Badge
                        label={attempt.status === "in_progress" ? "In progress" : attempt.status === "submitted" ? "Awaiting review" : attempt.passed ? "Passed" : "Failed"}
                        tone={attempt.status === "graded" ? (attempt.passed ? "passed" : "failed") : attempt.status}
                      />
                    </td>
                    <td className="px-4 py-3">
                      {attempt.status === "in_progress" ? (
                        <span className="text-muted">—</span>
                      ) : (
                        <>
                          {attempt.score}/{attempt.maxScore} · {attempt.percentage}%
                        </>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs text-muted">
                      {attempt.status === "in_progress" ? (
                        <Link href={`/student/attempt/${attempt.id}`} className="font-semibold text-brand hover:underline">
                          Resume
                        </Link>
                      ) : (
                        <Link href={`/student/results/${attempt.id}`} className="font-semibold text-brand hover:underline">
                          {formatDateTime(attempt.submittedAt)}
                        </Link>
                      )}
                    </td>
                  </tr>
                ))}
              </DataTable>
            </SectionCard>
          )}
        </div>
      </div>
    </div>
  );
}
