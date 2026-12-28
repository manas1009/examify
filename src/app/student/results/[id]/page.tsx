import Link from "next/link";
import { notFound } from "next/navigation";
import { AttemptReview } from "@/components/attempt-review";
import { Badge, PageHeader } from "@/components/ui";
import { getAttemptReview } from "@/lib/data";
import { requireRole } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return { title: `Attempt #${id} review` };
}

export default async function AttemptReviewPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireRole(["student"], "/student/results");
  const { id } = await params;
  const attemptId = Number(id);
  if (!Number.isFinite(attemptId)) notFound();

  const review = await getAttemptReview(attemptId);
  if (!review || review.attempt.studentId !== user.id) notFound();

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Detailed result"
        title={review.exam.title}
        subtitle={`Attempt #${review.attempt.attemptNumber} · submitted ${review.attempt.submittedAt?.toLocaleString("en-GB") ?? "—"}`}
        actions={
          <>
            <Link href="/student/results" className="btn btn-ghost">← All results</Link>
            {review.certificateId && (
              <a href={`/api/certificates/${review.certificateId}`} className="btn btn-primary">
                Download certificate ⬇
              </a>
            )}
          </>
        }
      />

      <div className="card flex flex-wrap items-center justify-between gap-4 p-5">
        <div className="flex flex-wrap items-center gap-2">
          <Badge
            label={review.attempt.status === "submitted" ? "Awaiting essay grading" : review.attempt.passed ? "Passed" : "Failed"}
            tone={review.attempt.status === "graded" ? (review.attempt.passed ? "passed" : "failed") : review.attempt.status}
          />
          <Badge label={`${review.attempt.percentage}%`} tone={review.attempt.passed ? "passed" : "failed"} />
          {review.attempt.autoSubmitted && <Badge label="Auto-submitted on expiry" tone="pending" />}
          <Badge label={`Pass mark ${review.exam.passingScore}%`} tone="published" />
        </div>
        {review.certificateId ? (
          <p className="font-mono text-xs text-muted">
            Certificate ID <span className="font-semibold text-fg">{review.certificateId}</span>
          </p>
        ) : (
          <p className="text-xs text-muted">
            Certificates are issued automatically once results are final and the pass mark is cleared.
          </p>
        )}
      </div>

      <AttemptReview review={review} showStudent />
    </div>
  );
}
