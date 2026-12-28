import Link from "next/link";
import { EmptyState, PageHeader, SectionCard, StatCard, formatDateTime } from "@/components/ui";
import { getGradingQueue } from "@/lib/data";
import { requireRole } from "@/lib/auth";

export const dynamic = "force-dynamic";
export const metadata = { title: "Grading queue" };

export default async function GradingQueuePage() {
  const user = await requireRole(["teacher", "admin"], "/teacher/grading");
  const queue = await getGradingQueue(user.role === "teacher" ? user.id : undefined);

  const totalEssays = queue.reduce((sum, row) => sum + row.pendingEssays, 0);
  const oldest = queue[0]?.submittedAt;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Manual grading"
        title="Essay grading queue"
        subtitle="Objective answers are graded automatically. Essay responses appear here for human review."
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Attempts waiting" value={queue.length} hint="submissions with ungraded essays" icon="✍️" tone="warn" />
        <StatCard label="Essays to review" value={totalEssays} hint="individual responses" icon="📄" />
        <StatCard
          label="Oldest submission"
          value={oldest ? formatDateTime(oldest).split(",")[0] : "—"}
          hint="first in, first reviewed"
          icon="⌛"
          tone="accent"
        />
      </div>

      {queue.length === 0 ? (
        <EmptyState
          icon="✅"
          title="Grading queue is clear"
          description="Every submitted essay has been reviewed. New submissions will appear here automatically."
          ctaHref="/teacher"
          ctaLabel="Back to overview"
        />
      ) : (
        <SectionCard title="Pending reviews" subtitle="Ordered by submission time">
          <ul className="space-y-3">
            {queue.map((row) => (
              <li
                key={row.attempt.id}
                className="hover-lift flex flex-wrap items-center justify-between gap-4 rounded-xl border border-line bg-[var(--surface-2)] p-4"
              >
                <div className="min-w-0">
                  <p className="font-semibold">{row.studentName}</p>
                  <p className="text-xs text-muted">
                    {row.studentEmail} {row.rollNumber ? `· ${row.rollNumber}` : ""}
                  </p>
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{row.examTitle}</p>
                  <p className="text-xs text-muted">
                    Submitted {formatDateTime(row.submittedAt)} · objective score {row.score}/{row.maxScore}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className="chip"
                    style={{ color: "var(--warn)", borderColor: "color-mix(in oklab, var(--warn), transparent 60%)" }}
                  >
                    {row.pendingEssays} essay{row.pendingEssays === 1 ? "" : "s"}
                  </span>
                  <Link href={`/teacher/grading/${row.attempt.id}`} className="btn btn-primary !px-3 !py-1.5 !text-xs">
                    Grade now
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        </SectionCard>
      )}
    </div>
  );
}
