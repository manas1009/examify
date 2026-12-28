import Link from "next/link";
import { Badge, EmptyState, PageHeader, SectionCard, formatDateTime } from "@/components/ui";
import { getStudentExamRows } from "@/lib/data";
import { requireRole } from "@/lib/auth";

export const dynamic = "force-dynamic";
export const metadata = { title: "Available exams" };

const availabilityMeta: Record<string, { label: string; tone: string; blurb: string }> = {
  open: { label: "Available now", tone: "passed", blurb: "You can start this exam immediately." },
  upcoming: { label: "Scheduled", tone: "pending", blurb: "Opens at the scheduled start time." },
  closed: { label: "Window closed", tone: "failed", blurb: "The submission window has ended." },
  exhausted: { label: "Attempts used", tone: "failed", blurb: "You have consumed every allowed attempt." },
};

export default async function StudentExamsPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const user = await requireRole(["student"], "/student/exams");
  const [{ error }, rows] = await Promise.all([searchParams, getStudentExamRows(user.id)]);

  const groups: Array<{ key: string; title: string; subtitle: string }> = [
    { key: "open", title: "Ready to attempt", subtitle: "Exams currently inside their availability window" },
    { key: "upcoming", title: "Scheduled", subtitle: "Published exams that have not opened yet" },
    { key: "closed", title: "Closed / completed window", subtitle: "Past exams — review your results any time" },
    { key: "exhausted", title: "Attempts exhausted", subtitle: "You have used all attempts for these exams" },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Examination centre"
        title="Available exams"
        subtitle="Every published exam you are eligible for, with attempt availability and pass marks."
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

      {rows.length === 0 ? (
        <EmptyState
          icon="📚"
          title="No exams published yet"
          description="As soon as a teacher publishes an exam within your schedule it will appear here automatically."
        />
      ) : (
        groups.map((group) => {
          const groupRows = rows.filter((row) => row.availability === group.key);
          if (groupRows.length === 0) return null;
          return (
            <SectionCard key={group.key} title={group.title} subtitle={group.subtitle}>
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {groupRows.map((row) => {
                  const meta = availabilityMeta[row.availability];
                  return (
                    <article key={row.exam.id} className="card hover-lift flex flex-col p-5">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <h3 className="font-display text-base font-semibold leading-snug">{row.exam.title}</h3>
                          <p className="mt-1 text-xs text-muted">{row.categoryName ?? "General"}</p>
                        </div>
                        <Badge label={meta.label} tone={meta.tone} />
                      </div>
                      <p className="mt-3 line-clamp-3 text-sm text-muted">{row.exam.description}</p>

                      <dl className="mt-4 grid grid-cols-2 gap-2 text-xs">
                        {[
                          ["Duration", `${row.exam.durationMinutes} min`],
                          ["Questions", `${row.questionCount}`],
                          ["Total points", `${row.totalPoints}`],
                          ["Pass mark", `${row.exam.passingScore}%`],
                          ["Attempts", `${row.attemptsUsed}/${row.exam.maxAttempts}`],
                          ["Window ends", row.exam.scheduledEnd ? formatDateTime(row.exam.scheduledEnd) : "Open"],
                        ].map(([label, value]) => (
                          <div key={label} className="rounded-lg border border-line bg-[var(--surface-2)] px-2.5 py-2">
                            <dt className="text-[0.62rem] uppercase tracking-wider text-muted">{label}</dt>
                            <dd className="mt-0.5 font-semibold">{value}</dd>
                          </div>
                        ))}
                      </dl>

                      {row.bestPercentage > 0 && (
                        <p className="mt-3 text-xs text-muted">
                          Best result so far:{" "}
                          <span className="font-semibold" style={{ color: row.passedBefore ? "var(--success)" : "var(--danger)" }}>
                            {row.bestPercentage}%
                          </span>
                        </p>
                      )}

                      <div className="mt-4 flex items-center gap-2 pt-1">
                        <Link href={`/student/exams/${row.exam.id}`} className="btn btn-primary flex-1">
                          {row.availability === "open" ? "Open exam" : "View details"}
                        </Link>
                        {row.attemptsUsed > 0 && (
                          <Link href="/student/results" className="btn btn-ghost">
                            Results
                          </Link>
                        )}
                      </div>
                      <p className="mt-2 text-[0.7rem] text-muted">{meta.blurb}</p>
                    </article>
                  );
                })}
              </div>
            </SectionCard>
          );
        })
      )}
    </div>
  );
}
