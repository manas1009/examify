import Link from "next/link";
import { StatusDoughnut, SkillRadar, TrendLine } from "@/components/charts";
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
import { getCategoryAccuracy, getStudentAttempts, getStudentExamRows } from "@/lib/data";
import { requireUser } from "@/lib/auth";

export const dynamic = "force-dynamic";
export const metadata = { title: "Student dashboard" };

const availabilityMeta: Record<string, { label: string; tone: string }> = {
  open: { label: "Available now", tone: "passed" },
  upcoming: { label: "Scheduled", tone: "pending" },
  closed: { label: "Window closed", tone: "failed" },
  exhausted: { label: "Attempts used", tone: "failed" },
};

export default async function StudentDashboard() {
  const user = await requireUser("/student");
  const [examRows, attemptRows, categoryAccuracy] = await Promise.all([
    getStudentExamRows(user.id),
    getStudentAttempts(user.id),
    getCategoryAccuracy(user.id),
  ]);

  const graded = attemptRows.filter((row) => row.attempt.status === "graded");
  const pendingGrading = attemptRows.filter((row) => row.attempt.status === "submitted");
  const available = examRows.filter((row) => row.availability === "open");
  const certificates = attemptRows.filter((row) => row.certificateId);
  const average =
    graded.length > 0
      ? Math.round((graded.reduce((sum, row) => sum + row.attempt.percentage, 0) / graded.length) * 10) / 10
      : 0;
  const best = graded.reduce((max, row) => Math.max(max, row.attempt.percentage), 0);

  const trendLabels = graded
    .slice(0, 8)
    .reverse()
    .map((row) => row.examTitle.split(" ").slice(0, 2).join(" "));
  const trendValues = graded
    .slice(0, 8)
    .reverse()
    .map((row) => row.attempt.percentage);

  const passedCount = graded.filter((row) => row.attempt.passed).length;
  const failedCount = graded.filter((row) => !row.attempt.passed).length;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Student workspace"
        title={`Welcome back, ${user.name.split(" ")[0]} 👋`}
        subtitle="Track upcoming exams, review graded attempts and download the certificates you have earned."
        actions={
          <>
            <Link href="/student/exams" className="btn btn-primary">Browse exams</Link>
            <Link href="/student/results" className="btn btn-ghost">View results</Link>
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Exams available" value={available.length} hint="within the current schedule window" icon="📝" />
        <StatCard
          label="Attempts taken"
          value={attemptRows.length}
          hint={`${pendingGrading.length} awaiting essay review`}
          icon="✅"
          tone="accent"
        />
        <StatCard label="Average score" value={`${average}%`} hint={`personal best ${best}%`} icon="🎯" tone="success" />
        <StatCard label="Certificates" value={certificates.length} hint="issued for passing attempts" icon="🎓" tone="warn" />
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <SectionCard title="Score progression" subtitle="Percentage achieved per graded attempt" className="xl:col-span-2">
          {trendValues.length > 0 ? (
            <TrendLine labels={trendLabels.length ? trendLabels : ["—"]} values={trendValues} />
          ) : (
            <p className="py-16 text-center text-sm text-muted">
              Sit your first exam to unlock your progression chart.
            </p>
          )}
        </SectionCard>
        <SectionCard title="Pass / fail split" subtitle="Across graded attempts">
          {graded.length > 0 ? (
            <StatusDoughnut passed={passedCount} failed={failedCount} pending={pendingGrading.length} />
          ) : (
            <p className="py-16 text-center text-sm text-muted">No graded attempts yet.</p>
          )}
        </SectionCard>
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <SectionCard title="Category accuracy" subtitle="Graded answer correctness by subject area" className="xl:col-span-2">
          {categoryAccuracy.length > 0 ? (
            <SkillRadar
              labels={categoryAccuracy.map((row) => row.name)}
              values={categoryAccuracy.map((row) => row.accuracy)}
            />
          ) : (
            <p className="py-16 text-center text-sm text-muted">Complete an exam to see category strengths.</p>
          )}
        </SectionCard>

        <SectionCard title="Up next" subtitle="Exams you can start right now">
          {available.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted">No exams are currently open for you.</p>
          ) : (
            <ul className="space-y-3">
              {available.slice(0, 4).map((row) => (
                <li key={row.exam.id} className="rounded-xl border border-line bg-[var(--surface-2)] p-3.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold">{row.exam.title}</p>
                      <p className="mt-0.5 text-xs text-muted">
                        {row.categoryName ?? "General"} · {row.questionCount} questions · {row.exam.durationMinutes} min
                      </p>
                    </div>
                    <Badge label={`Try ${row.nextAttemptNumber}/${row.exam.maxAttempts}`} tone="published" />
                  </div>
                  <div className="mt-3 flex items-center justify-between gap-3">
                    <span className="text-xs text-muted">Pass mark {row.exam.passingScore}%</span>
                    <Link href={`/student/exams/${row.exam.id}`} className="btn btn-primary !px-3 !py-1.5 !text-xs">
                      Start
                    </Link>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </SectionCard>
      </div>

      <SectionCard title="Recent attempts" subtitle="Latest submissions with grading status">
        {attemptRows.length === 0 ? (
          <EmptyState
            icon="🧭"
            title="No attempts recorded"
            description="Once you complete an exam it will appear here with full analytics and feedback."
            ctaHref="/student/exams"
            ctaLabel="Find an exam"
          />
        ) : (
          <DataTable headers={["Exam", "Attempt", "Score", "Result", "Status", "Submitted"]}>
            {attemptRows.slice(0, 6).map((row) => (
              <tr key={row.attempt.id} className="transition hover:bg-[var(--surface-2)]">
                <td className="px-4 py-3">
                  <p className="font-medium">{row.examTitle}</p>
                  <p className="text-xs text-muted">{row.categoryName ?? "General"}</p>
                </td>
                <td className="px-4 py-3 text-muted">Attempt #{row.attempt.attemptNumber}</td>
                <td className="px-4 py-3">
                  <span className="font-semibold">
                    {row.attempt.score}/{row.attempt.maxScore}
                  </span>
                  <div className="mt-1 w-24">
                    <Progress value={row.attempt.percentage} tone={row.attempt.passed ? "success" : "danger"} />
                  </div>
                </td>
                <td className="px-4 py-3">
                  {row.attempt.status === "submitted" ? (
                    <Badge label="Pending" tone="pending" />
                  ) : (
                    <Badge label={`${row.attempt.percentage}%`} tone={row.attempt.passed ? "passed" : "failed"} />
                  )}
                </td>
                <td className="px-4 py-3">
                  <Badge
                    label={row.attempt.status === "submitted" ? "Awaiting review" : row.attempt.passed ? "Passed" : "Failed"}
                    tone={row.attempt.status === "submitted" ? "submitted" : row.attempt.passed ? "passed" : "failed"}
                  />
                </td>
                <td className="px-4 py-3 text-xs text-muted">{formatDateTime(row.attempt.submittedAt)}</td>
              </tr>
            ))}
          </DataTable>
        )}
      </SectionCard>
    </div>
  );
}
