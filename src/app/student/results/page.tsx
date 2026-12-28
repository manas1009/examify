import Link from "next/link";
import { StatusDoughnut, TrendLine } from "@/components/charts";
import {
  Badge,
  DataTable,
  EmptyState,
  PageHeader,
  Progress,
  SectionCard,
  StatCard,
  formatDateTime,
} from "@/components/ui";
import { getStudentAttempts } from "@/lib/data";
import { requireRole } from "@/lib/auth";

export const dynamic = "force-dynamic";
export const metadata = { title: "Results & review" };

export default async function StudentResultsPage() {
  const user = await requireRole(["student"], "/student/results");
  const rows = await getStudentAttempts(user.id);

  const graded = rows.filter((row) => row.attempt.status === "graded");
  const pending = rows.filter((row) => row.attempt.status === "submitted");
  const inProgress = rows.filter((row) => row.attempt.status === "in_progress");
  const passed = graded.filter((row) => row.attempt.passed).length;
  const average =
    graded.length > 0
      ? Math.round((graded.reduce((sum, row) => sum + row.attempt.percentage, 0) / graded.length) * 10) / 10
      : 0;

  const trend = [...graded]
    .sort((a, b) => a.attempt.startedAt.getTime() - b.attempt.startedAt.getTime())
    .map((row) => ({
      label: row.examTitle.split(" ").slice(0, 2).join(" "),
      value: row.attempt.percentage,
    }));

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Performance"
        title="Results & review"
        subtitle="Every attempt with scores, grading status and a detailed answer-by-answer breakdown."
        actions={<Link href="/student/exams" className="btn btn-ghost">Browse exams</Link>}
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Graded attempts" value={graded.length} hint={`${pending.length} awaiting essay review`} icon="📄" />
        <StatCard label="Average score" value={`${average}%`} hint="across graded attempts" icon="📊" tone="accent" />
        <StatCard label="Passes" value={passed} hint={`${graded.length - passed} below pass mark`} icon="✅" tone="success" />
        <StatCard
          label="In progress"
          value={inProgress.length}
          hint={inProgress.length > 0 ? "Finish before the deadline" : "Nothing running"}
          icon="⏱️"
          tone="warn"
        />
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <SectionCard title="Score trend" subtitle="Chronological percentage per attempt" className="xl:col-span-2">
          {trend.length > 0 ? (
            <TrendLine labels={trend.map((item) => item.label)} values={trend.map((item) => item.value)} />
          ) : (
            <p className="py-16 text-center text-sm text-muted">Graded attempts will plot here.</p>
          )}
        </SectionCard>
        <SectionCard title="Outcome distribution" subtitle="Pass / fail / pending">
          {rows.length > 0 ? (
            <StatusDoughnut passed={passed} failed={graded.length - passed} pending={pending.length} />
          ) : (
            <p className="py-16 text-center text-sm text-muted">No data yet.</p>
          )}
        </SectionCard>
      </div>

      <SectionCard title="Attempt history" subtitle="Chronological record of every attempt">
        {rows.length === 0 ? (
          <EmptyState
            icon="📈"
            title="No attempts yet"
            description="Start an exam from the examination centre to build your result history."
            ctaHref="/student/exams"
            ctaLabel="Go to exams"
          />
        ) : (
          <DataTable headers={["Exam", "Attempt", "Score", "Result", "Certificate", "Submitted", ""]}>
            {rows.map((row) => (
              <tr key={row.attempt.id} className="transition hover:bg-[var(--surface-2)]">
                <td className="px-4 py-3">
                  <p className="font-medium">{row.examTitle}</p>
                  <p className="text-xs text-muted">{row.categoryName ?? "General"}</p>
                </td>
                <td className="px-4 py-3 text-muted">#{row.attempt.attemptNumber}</td>
                <td className="px-4 py-3">
                  {row.attempt.status === "in_progress" ? (
                    <span className="text-muted">—</span>
                  ) : (
                    <>
                      <span className="font-semibold">
                        {row.attempt.score}/{row.attempt.maxScore}
                      </span>
                      <div className="mt-1 w-24">
                        <Progress value={row.attempt.percentage} tone={row.attempt.passed ? "success" : "danger"} />
                      </div>
                    </>
                  )}
                </td>
                <td className="px-4 py-3">
                  <Badge
                    label={
                      row.attempt.status === "in_progress"
                        ? "In progress"
                        : row.attempt.status === "submitted"
                          ? "Awaiting review"
                          : `${row.attempt.percentage}% ${row.attempt.passed ? "PASS" : "FAIL"}`
                    }
                    tone={
                      row.attempt.status === "graded"
                        ? row.attempt.passed
                          ? "passed"
                          : "failed"
                        : row.attempt.status
                    }
                  />
                </td>
                <td className="px-4 py-3">
                  {row.certificateId ? (
                    <a
                      href={`/api/certificates/${row.certificateId}`}
                      className="font-mono text-xs text-brand hover:underline"
                    >
                      {row.certificateId}
                    </a>
                  ) : (
                    <span className="text-xs text-muted">—</span>
                  )}
                </td>
                <td className="px-4 py-3 text-xs text-muted">{formatDateTime(row.attempt.submittedAt)}</td>
                <td className="px-4 py-3 text-right">
                  {row.attempt.status === "in_progress" ? (
                    <Link href={`/student/attempt/${row.attempt.id}`} className="btn btn-primary !px-3 !py-1.5 !text-xs">
                      Resume
                    </Link>
                  ) : (
                    <Link href={`/student/results/${row.attempt.id}`} className="btn btn-ghost !px-3 !py-1.5 !text-xs">
                      Review
                    </Link>
                  )}
                </td>
              </tr>
            ))}
          </DataTable>
        )}
      </SectionCard>
    </div>
  );
}
