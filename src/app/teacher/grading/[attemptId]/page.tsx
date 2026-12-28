import Link from "next/link";
import { notFound } from "next/navigation";
import { AttemptReview } from "@/components/attempt-review";
import { EssayGrader } from "@/components/essay-grader";
import { Badge, PageHeader, SectionCard } from "@/components/ui";
import { getAttemptReview } from "@/lib/data";
import { requireRole } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function GradeAttemptPage({ params }: { params: Promise<{ attemptId: string }> }) {
  await requireRole(["teacher", "admin"], "/teacher/grading");
  const { attemptId } = await params;
  const id = Number(attemptId);
  if (!Number.isFinite(id)) notFound();

  const review = await getAttemptReview(id);
  if (!review) notFound();

  const essays = review.answers.filter((row) => row.question.type === "essay");

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Manual grading"
        title={`${review.student.name} · ${review.exam.title}`}
        subtitle={`Attempt #${review.attempt.attemptNumber} · submitted ${review.attempt.submittedAt?.toLocaleString("en-GB") ?? "—"}`}
        actions={
          <>
            <Link href="/teacher/grading" className="btn btn-ghost">← Queue</Link>
            {review.certificateId && (
              <a href={`/api/certificates/${review.certificateId}`} className="btn btn-ghost">
                Certificate PDF
              </a>
            )}
          </>
        }
      />

      <div className="card flex flex-wrap items-center gap-2 p-4">
        <Badge
          label={review.attempt.status === "graded" ? "Finalised" : "Awaiting grading"}
          tone={review.attempt.status === "graded" ? "passed" : "pending"}
        />
        <Badge label={`${review.attempt.percentage}%`} tone={review.attempt.passed ? "passed" : "failed"} />
        <Badge label={`Pass mark ${review.exam.passingScore}%`} tone="published" />
        <Badge label={`${essays.filter((row) => row.answer.isGraded).length}/${essays.length} essays graded`} tone="accent" />
        {review.attempt.autoSubmitted && <Badge label="Auto-submitted on expiry" tone="pending" />}
      </div>

      <SectionCard title="Essay responses" subtitle="Award marks against the marking guide and leave feedback">
        {essays.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted">This attempt contains no essay questions.</p>
        ) : (
          <ol className="space-y-4">
            {essays.map((row, index) => {
              const maxPoints = row.points ?? row.question.points;
              return (
                <li key={row.answer.id} className="rounded-xl border border-line bg-[var(--surface-2)] p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="text-[0.62rem] font-bold uppercase tracking-wider text-muted">
                        Essay {index + 1} · {maxPoints} points
                      </p>
                      <p className="mt-1.5 font-medium">{row.question.questionText}</p>
                    </div>
                    <Badge
                      label={row.answer.isGraded ? `${row.answer.pointsAwarded}/${maxPoints} awarded` : "Ungraded"}
                      tone={row.answer.isGraded ? "passed" : "pending"}
                    />
                  </div>

                  <div className="mt-3 rounded-lg border border-line bg-[var(--surface)] px-3.5 py-3">
                    <p className="text-[0.62rem] font-bold uppercase tracking-wider text-muted">Student response</p>
                    <p className="mt-1.5 whitespace-pre-wrap text-sm leading-relaxed">
                      {row.answer.response.trim() || "— left blank —"}
                    </p>
                    <p className="mt-2 text-xs text-muted">
                      {(row.answer.response.trim().split(/\s+/).filter(Boolean).length)} words
                    </p>
                  </div>

                  {row.question.correctAnswer && (
                    <div className="mt-3 rounded-lg border border-line bg-[var(--surface)] px-3.5 py-3">
                      <p className="text-[0.62rem] font-bold uppercase tracking-wider text-muted">Marking guide</p>
                      <p className="mt-1.5 text-sm">{row.question.correctAnswer}</p>
                    </div>
                  )}

                  <EssayGrader
                    attemptId={review.attempt.id}
                    answerId={row.answer.id}
                    maxPoints={maxPoints}
                    awarded={row.answer.pointsAwarded}
                    feedback={row.answer.feedback}
                  />
                </li>
              );
            })}
          </ol>
        )}
      </SectionCard>

      <AttemptReview review={review} showStudent />
    </div>
  );
}
